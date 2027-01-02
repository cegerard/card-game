import type {
  DebuffReport,
  HealingReport,
  ShieldAppliedReport,
  Step,
} from '@card-game/shared-types';
import { StepKind } from '@card-game/shared-types';
import { fightingContextOf } from '../fight-simulator/fighting-context-of';
import { reactiveKillSteps } from '../fight-simulator/reactive-kill-steps';
import { turnStartHealSteps } from '../fight-simulator/healing-tick-step';
import { AttackReport } from '../fight-simulator/@types/attack-report';
import { FightingCard } from '../cards/fighting-card';
import { Player } from '../player';
import { CardDeathSubscriber } from '../fight-simulator/card-death-subscriber';
import {
  ActionReport,
  SKILL_STEPS,
  SkillStepsActionReport,
} from '../fight-simulator/@types/action-report';
import { AttackResult } from '../cards/@types/action-result/attack-result';
import { HealingResult } from '../cards/@types/action-result/healing-result';
import { FightingContext } from '../cards/@types/fighting-context';
import {
  BuffResult,
  DebuffResult,
} from '../cards/@types/action-result/alteration-result';
import {
  AttackSkillResults,
  SkillKind,
  SkillResults,
} from '../cards/skills/skill';
import { DeathSkillHandler } from '../fight-simulator/death-skill-handler';
import { ShieldResult } from '../cards/@types/action-result/shield-result';
import { triggerReactiveSkills } from '../fight-simulator/reactive-skill-checker';
import {
  attackSideResults,
  skillResultsToSteps,
} from '../fight-simulator/skill-results-to-steps';
import { effectResultsToSteps } from '../fight-simulator/effect-results-to-steps';
import { EndEventProcessor } from '../fight-simulator/end-event-processor';
import {
  SurvivedReactor,
  fightSurvivedReactor,
} from '../fight-simulator/survived-reactions';
import { BLEED_STACKS_APPLIED } from '../trigger/bleed-stacks-applied';
import { TURN_START } from '../trigger/turn-start';
import { ENEMY_ATTACK } from '../trigger/enemy-attack';
import { ATTACK_INTERCEPTED } from '../trigger/attack-intercepted';
import { POISON_APPLIED } from '../trigger/poison-applied';
import { ENEMY_TURN_START } from '../trigger/enemy-turn-start';
import { AFTER_ATTACK } from '../trigger/after-attack';
import { ALLY_SKILL_USED } from '../trigger/ally-skill-used';
import { SpecialStanceActionReport } from '../fight-simulator/@types/special-stance-report';
import { SpecialResult } from '../cards/@types/action-result/special-result';
import {
  concealmentStartedReport,
  revealAttacker,
} from '../fight-simulator/concealment-steps';
import {
  stanceEndedReport,
  stanceStartedReport,
} from '../fight-simulator/stance-steps';
import { battlefieldStartedSteps } from '../fight-simulator/battlefield-steps';
import {
  deathStep,
  defenseSteps,
  executionReactionSteps,
  hitDamage,
  survivedSteps,
  detonationSteps,
} from '../fight-simulator/hit-steps';

type SplittedSteps = {
  actionSteps: Step[];
  statusChangeSteps: Step[];
};

export class ActionStage {
  private player1: Player;
  private player2: Player;
  private eventBroker: {
    onCardDeath: CardDeathSubscriber[];
  };
  private deathSkillHandler: DeathSkillHandler;
  private endEventProcessor?: EndEventProcessor;
  /** What a card does after a SURVIVE skill kept it alive. */
  private readonly survivedReactor: SurvivedReactor;

  public constructor(
    player1: Player,
    player2: Player,
    eventBroker: {
      onCardDeath: CardDeathSubscriber[];
    },
    deathSkillHandler: DeathSkillHandler,
    endEventProcessor?: EndEventProcessor,
  ) {
    this.player1 = player1;
    this.player2 = player2;
    this.eventBroker = eventBroker;
    this.deathSkillHandler = deathSkillHandler;
    this.endEventProcessor = endEventProcessor;
    this.survivedReactor = fightSurvivedReactor(
      (card) => fightingContextOf(card, this.player1, this.player2),
      eventBroker,
      deathSkillHandler,
      endEventProcessor,
    );
  }

  public computeNextAction(cards: FightingCard[]): Step[] {
    const steps: SplittedSteps = { actionSteps: [], statusChangeSteps: [] };

    cards.forEach((card) => {
      card.beginTurn();
      steps.actionSteps.push(
        ...turnStartHealSteps(
          card,
          fightingContextOf(card, this.player1, this.player2).sourcePlayer,
        ),
      );
      steps.actionSteps.push(...this.dispatchEnemyTurnStart(card));
      if (card.frozenLevel > 0 || card.isStunted) return;

      card.beginAction();
      card.tickSkills();

      const turnStart = this.launchTurnStartSkills(card);
      steps.actionSteps.push(...this.flatSteps(turnStart.reports));
      if (turnStart.reports.length > 0 && !this.canAct(card)) {
        if (turnStart.struck) {
          steps.actionSteps.push(...this.dispatchAllySkillUsed(card));
        }
        return;
      }

      const action = this.launchAction(card);
      const { actionSteps, statusChangeSteps } = this.convertIntoSteps(
        action.reports,
      );
      steps.actionSteps.push(...actionSteps);
      if (turnStart.struck || action.skillUsed) {
        steps.actionSteps.push(...this.dispatchAllySkillUsed(card));
      }
      steps.statusChangeSteps.push(...statusChangeSteps);
    });

    return [...steps.actionSteps, ...steps.statusChangeSteps];
  }

  /** The action of the card, and whether it used a skill rather than its plain attack. */
  private launchAction(card: FightingCard): {
    reports: ActionReport[];
    skillUsed: boolean;
  } {
    const castsSpecial = card.canCastSpecial(
      fightingContextOf(card, this.player1, this.player2),
    );
    const offensive = !castsSpecial || card.specialKind() === 'specialAttack';
    if (offensive && card.failsOffensiveAction()) {
      return { reports: [this.actionFailedReport(card)], skillUsed: false };
    }

    if (castsSpecial) {
      return { reports: [this.launchSpecial(card)], skillUsed: true };
    }

    const skillReports = this.launchNextActionSkills(card);
    return skillReports
      ? { reports: skillReports, skillUsed: true }
      : { reports: [this.launchAttack(card)], skillUsed: false };
  }

  /**
   * An entanglement took the action away: nothing is launched and the gauge
   * stays as it was. The regular action counts as offensive, whatever
   * `next-action` skill would have replaced the plain attack.
   */
  private actionFailedReport(card: FightingCard): SkillStepsActionReport {
    return {
      kind: SKILL_STEPS,
      steps: [
        {
          kind: StepKind.ActionFailed,
          card: card.identityInfo,
          cause: 'entangle',
        },
      ],
    };
  }

  /** Tells the opponents of the card its turn starts. */
  private dispatchEnemyTurnStart(card: FightingCard): Step[] {
    const { opponentPlayer } = fightingContextOf(
      card,
      this.player1,
      this.player2,
    );

    return opponentPlayer.playableCards.flatMap((opponent) =>
      this.launchOwnReactions(opponent, ENEMY_TURN_START, {
        ...fightingContextOf(opponent, this.player1, this.player2),
        startingEnemy: card,
      }),
    );
  }

  /** Tells the teammates of the card it just used a skill. */
  private dispatchAllySkillUsed(card: FightingCard): Step[] {
    const team = this.player1.ownCard(card) ? this.player1 : this.player2;

    return team.playableCards
      .filter((teammate) => teammate !== card)
      .flatMap((teammate) =>
        this.launchOwnReactions(
          teammate,
          ALLY_SKILL_USED,
          fightingContextOf(teammate, this.player1, this.player2),
        ),
      );
  }

  /** A strike at the start of the turn may have killed the card or its last opponent. */
  private canAct(card: FightingCard): boolean {
    const opponent = this.player1.ownCard(card) ? this.player2 : this.player1;

    return !card.isDead() && opponent.playableCards.length > 0;
  }

  /** Steps of reports whose deaths must follow them right away. */
  private flatSteps(reports: ActionReport[]): Step[] {
    const { actionSteps, statusChangeSteps } = this.convertIntoSteps(reports);

    return [...actionSteps, ...statusChangeSteps];
  }

  private launchAttack(card: FightingCard): AttackReport {
    const attackResults = card.launchAttack(
      fightingContextOf(card, this.player1, this.player2),
    );
    const report: AttackReport = {
      kind: StepKind.Attack,
      attack: {
        name: attackResults.name,
        attacker: card.identityInfo,
        damages: [],
        energy: card.increaseSpecialEnergy(),
      },
      statusChanges: [],
      survivedSteps: [],
      detonationSteps: [],
      concealmentEndedReports: [],
    };

    this.handleAttackResult(attackResults.results, report, card);
    report.sideSteps = skillResultsToSteps(
      card,
      attackSideResults(card, attackResults),
    );

    return report;
  }

  private launchNextActionSkills(card: FightingCard): ActionReport[] | null {
    const context = fightingContextOf(card, this.player1, this.player2);
    const skillResults = card.launchSkills('next-action', context);
    const attackSkill = skillResults.find(
      (r): r is AttackSkillResults => r.skillKind === SkillKind.Attack,
    );
    if (!attackSkill) {
      const action =
        this.supportReport(card, skillResults) ??
        this.diveReport(card, skillResults);
      return action && [action];
    }

    const result: AttackReport = {
      kind: StepKind.Attack,
      attack: {
        name: attackSkill.name,
        attacker: card.identityInfo,
        damages: [],
        energy: card.increaseSpecialEnergy(),
      },
      statusChanges: [],
      survivedSteps: [],
      detonationSteps: [],
      concealmentEndedReports: [],
    };

    this.handleAttackResult(attackSkill.results, result, card);
    result.precedingSteps = skillResultsToSteps(
      card,
      skillResults.filter((r) => r.skillKind === SkillKind.Concealment),
    );
    result.executionSteps = executionReactionSteps(
      card,
      attackSkill.name,
      attackSkill.executions?.results ?? [],
      this.survivedReactor,
    );
    result.sideSteps = skillResultsToSteps(
      card,
      attackSideResults(card, attackSkill),
    );
    this.attachStanceReports(card, attackSkill, result);
    result.endEventSteps = this.endEventSteps(card, attackSkill);
    if (attackSkill.lowHealthDebuff) {
      result.debuffReport = this.buildDebuffReport(
        card,
        attackSkill.lowHealthDebuff.name,
        attackSkill.lowHealthDebuff.results,
      );
    }

    return [
      result,
      ...(attackSkill.splash?.results.length > 0
        ? [this.reportStrike(card, attackSkill.splash)]
        : []),
    ];
  }

  /** What an exhausted skill lets go of: its event-bound buffs and effects. */
  private endEventSteps(card: FightingCard, skill: SkillResults): Step[] {
    if (!skill.endEvent || !this.endEventProcessor) return [];

    return this.endEventProcessor.processEndEvent(
      skill.endEvent,
      card.identityInfo,
      skill.powerId,
    );
  }

  private attachStanceReports(
    card: FightingCard,
    attackSkill: AttackSkillResults,
    report: AttackReport,
  ): void {
    if (attackSkill.stanceStarted) {
      report.stanceStartedReport = stanceStartedReport(
        card,
        attackSkill.stanceStarted,
      );
    }
    if (attackSkill.stanceEnded) {
      report.stanceEndedReport = stanceEndedReport(
        card,
        attackSkill.stanceEnded,
      );
    }
  }

  /**
   * A support that helped somebody on `next-action` takes the action of the
   * card, which still charges its special like an attack would.
   */
  private supportReport(
    card: FightingCard,
    skillResults: SkillResults[],
  ): SkillStepsActionReport | null {
    const support = skillResults.find(
      (r) => r.skillKind === SkillKind.Support && r.results.length > 0,
    );
    if (!support) return null;

    card.increaseSpecialEnergy();
    return { kind: SKILL_STEPS, steps: skillResultsToSteps(card, [support]) };
  }

  /**
   * A concealment fired on `next-action` takes the action instead of the
   * attack: the card dives out of sight and strikes nobody this turn.
   */
  private diveReport(
    card: FightingCard,
    skillResults: SkillResults[],
  ): SkillStepsActionReport | null {
    const dive = skillResults.find(
      (r) => r.skillKind === SkillKind.Concealment,
    );
    if (!dive) return null;

    return { kind: SKILL_STEPS, steps: skillResultsToSteps(card, [dive]) };
  }

  /**
   * Skills fired at the start of the card turn, before its own action and its
   * special check, reported in the order they fired. They add to the action
   * rather than replace it; an attack that struck nobody reports nothing.
   * `struck` tells whether one of them was an attack that struck somebody.
   */
  private launchTurnStartSkills(card: FightingCard): {
    reports: ActionReport[];
    struck: boolean;
  } {
    const results = card.launchSkills(
      TURN_START,
      fightingContextOf(card, this.player1, this.player2),
    );
    const isStrike = (r: SkillResults): r is AttackSkillResults =>
      r.skillKind === SkillKind.Attack && r.results.length > 0;

    return {
      reports: results.flatMap((result): ActionReport[] => {
        if (result.skillKind !== SkillKind.Attack) {
          return [this.turnStartSkillReport(card, result)];
        }
        return isStrike(result)
          ? this.turnStartStrikeReports(card, result)
          : [];
      }),
      struck: results.some(isStrike),
    };
  }

  /** What a turn-start skill that strikes nobody did, deaths it caused included. */
  private turnStartSkillReport(
    card: FightingCard,
    result: SkillResults,
  ): SkillStepsActionReport {
    return {
      kind: SKILL_STEPS,
      steps: [
        ...skillResultsToSteps(
          card,
          [result],
          this.endEventProcessor,
          this.survivedReactor,
        ),
        ...reactiveKillSteps(
          [result],
          card,
          this.eventBroker,
          this.deathSkillHandler,
        ),
      ],
    };
  }

  private turnStartStrikeReports(
    card: FightingCard,
    attackSkill: AttackSkillResults,
  ): AttackReport[] {
    const reports = [attackSkill, attackSkill.splash]
      .filter((strike) => strike?.results.length > 0)
      .map((strike) => this.reportStrike(card, strike));
    reports[0].executionSteps = executionReactionSteps(
      card,
      attackSkill.name,
      attackSkill.executions?.results ?? [],
      this.survivedReactor,
    );
    reports[0].sideSteps = skillResultsToSteps(
      card,
      attackSideResults(card, attackSkill),
    );
    this.attachStanceReports(card, attackSkill, reports[0]);
    reports[0].endEventSteps = this.endEventSteps(card, attackSkill);
    if (attackSkill.lowHealthDebuff) {
      reports[0].debuffReport = this.buildDebuffReport(
        card,
        attackSkill.lowHealthDebuff.name,
        attackSkill.lowHealthDebuff.results,
      );
    }

    return reports;
  }

  private reportStrike(
    card: FightingCard,
    strike: { name?: string; results: AttackResult[] },
  ): AttackReport {
    const report: AttackReport = {
      kind: StepKind.Attack,
      attack: {
        name: strike.name,
        attacker: card.identityInfo,
        damages: [],
        energy: card.actualEnergy,
      },
      statusChanges: [],
      survivedSteps: [],
      detonationSteps: [],
      concealmentEndedReports: [],
    };
    this.handleAttackResult(strike.results, report, card);

    return report;
  }

  private launchSpecial(card: FightingCard): ActionReport {
    if (card.specialKind() === 'specialAttack') {
      return this.computeSpecialAttackResult(card);
    }

    if (card.specialKind() === 'specialHealing') {
      return this.computeSpecialHealingResult(card);
    }

    if (card.specialKind() === 'specialStance') {
      return this.computeSpecialStanceResult(card);
    }

    throw new Error(`Unknown special kind: ${card.specialKind()}`);
  }

  private computeSpecialAttackResult(card: FightingCard): AttackReport {
    const specialResults = card.launchSpecial(
      fightingContextOf(card, this.player1, this.player2),
    );
    const result: AttackReport = {
      kind: StepKind.SpecialAttack,
      attack: {
        name: specialResults.name,
        attacker: card.identityInfo,
        damages: [],
        energy: card.resetSpecialEnergy(specialResults.energyRefund),
      },
      statusChanges: [],
      survivedSteps: [],
      detonationSteps: [],
      concealmentEndedReports: [],
    };
    const actionResults = specialResults.actionResults as AttackResult[];

    this.handleAttackResult(actionResults, result, card);
    result.executionSteps = executionReactionSteps(
      card,
      specialResults.name,
      specialResults.executions ?? [],
      this.survivedReactor,
    );
    if (specialResults.battlefield) {
      result.battlefieldSteps = battlefieldStartedSteps(
        card,
        specialResults.battlefield,
      );
    }

    Object.assign(result, this.specialSideReports(card, specialResults));

    return result;
  }

  private computeSpecialStanceResult(
    card: FightingCard,
  ): SpecialStanceActionReport {
    const specialResults = card.launchSpecial(
      fightingContextOf(card, this.player1, this.player2),
    );
    const {
      stanceStartedReport,
      buffReport,
      debuffReport,
      shieldAppliedReport,
    } = this.specialSideReports(card, specialResults);
    return {
      kind: StepKind.SpecialStance,
      step: {
        kind: StepKind.SpecialStance,
        name: specialResults.name,
        caster: card.identityInfo,
        energy: card.resetSpecialEnergy(),
      },
      followUps: [
        stanceStartedReport,
        buffReport,
        debuffReport,
        shieldAppliedReport,
        specialResults.concealmentStarted &&
          concealmentStartedReport(card, specialResults.concealmentStarted),
        ...(specialResults.battlefield
          ? battlefieldStartedSteps(card, specialResults.battlefield)
          : []),
      ].filter((step) => step !== undefined),
    };
  }

  /** The steps a special brings on top of its hits or heals. */
  private specialSideReports(
    card: FightingCard,
    specialResults: SpecialResult,
  ): Pick<
    AttackReport,
    | 'buffReport'
    | 'debuffReport'
    | 'shieldAppliedReport'
    | 'stanceStartedReport'
  > {
    const buffs = specialResults.alterationResults.filter(
      (r): r is BuffResult => r.alteration.polarity === 'buff',
    );
    const debuffs = specialResults.alterationResults.filter(
      (r): r is DebuffResult => r.alteration.polarity === 'debuff',
    );

    return {
      buffReport:
        buffs.length > 0
          ? {
              kind: StepKind.Buff,
              name: specialResults.name,
              source: card.identityInfo,
              alterations: buffs.map((buffResult) => ({
                target: buffResult.target,
                kind: buffResult.alteration.type,
                value: buffResult.alteration.value,
                remainingTurns: buffResult.alteration.duration,
              })),
              energy: 0,
            }
          : undefined,
      debuffReport:
        debuffs.length > 0
          ? this.buildDebuffReport(card, specialResults.name, debuffs)
          : undefined,
      shieldAppliedReport:
        specialResults.shieldResults.length > 0
          ? this.buildShieldAppliedReport(
              card,
              specialResults.name,
              specialResults.shieldResults,
            )
          : undefined,
      stanceStartedReport:
        specialResults.stanceStarted &&
        stanceStartedReport(card, specialResults.stanceStarted),
    };
  }

  /** The heal step, then the shield laid on the healed targets or its own. */
  private computeSpecialHealingResult(
    card: FightingCard,
  ): SkillStepsActionReport {
    const specialResults = card.launchSpecial(
      fightingContextOf(card, this.player1, this.player2),
    );
    const healing: HealingReport = {
      kind: StepKind.Healing,
      name: specialResults.name,
      source: card.identityInfo,
      energy: card.resetSpecialEnergy(),
      heal: (specialResults.actionResults as HealingResult[]).map(
        ({ target, healed, remainingHealth }) => ({
          target: target.identityInfo,
          healed,
          remainingHealth,
        }),
      ),
    };
    const { shieldAppliedReport } = this.specialSideReports(
      card,
      specialResults,
    );

    return {
      kind: SKILL_STEPS,
      steps: shieldAppliedReport ? [healing, shieldAppliedReport] : [healing],
    };
  }

  private convertIntoSteps(attacksReports: ActionReport[]): SplittedSteps {
    return attacksReports.reduce(
      (acc: SplittedSteps, report) => {
        if (report.kind === 'attack' || report.kind === 'special_attack') {
          acc.actionSteps.push(...(report.precedingSteps ?? []));
          acc.actionSteps.push({
            kind: report.kind,
            ...report.attack,
          } as Step);
          acc.actionSteps.push(...report.detonationSteps);
          acc.actionSteps.push(...(report.executionSteps ?? []));
          acc.actionSteps.push(...report.concealmentEndedReports);
          acc.actionSteps.push(...(report.sideSteps ?? []));
          acc.actionSteps.push(...(report.battlefieldSteps ?? []));

          if (report.buffReport) {
            acc.actionSteps.push(report.buffReport);
          }

          if (report.debuffReport) {
            acc.actionSteps.push(report.debuffReport);
          }

          if (report.shieldAppliedReport) {
            acc.actionSteps.push(report.shieldAppliedReport);
          }

          if (report.stanceStartedReport) {
            acc.actionSteps.push(report.stanceStartedReport);
          }

          if (report.stanceEndedReport) {
            acc.actionSteps.push(report.stanceEndedReport);
          }

          acc.actionSteps.push(...(report.endEventSteps ?? []));

          report.survivedSteps.forEach((step) => {
            acc.actionSteps.push(step);
          });

          report.statusChanges.forEach((statusChange) => {
            acc.statusChangeSteps.push(statusChange);
          });
        }

        if (report.kind === StepKind.SpecialStance) {
          acc.actionSteps.push(report.step, ...report.followUps);
        }

        if (report.kind === SKILL_STEPS) {
          acc.actionSteps.push(...report.steps);
        }

        return acc;
      },
      { actionSteps: [], statusChangeSteps: [] },
    );
  }

  private handleAttackResult(
    attackResults: AttackResult[],
    report: AttackReport,
    attackerCard: FightingCard,
  ): void {
    if (attackResults.length > 0) {
      report.concealmentEndedReports.push(...revealAttacker(attackerCard));
      attackerCard.consumeEmpowerment();
    }
    const reportedDeaths = new Set<FightingCard>();
    let stolenLife = 0;

    attackResults.forEach((damageDealt) => {
      if (!damageDealt.dodge && attackerCard.hasLifesteal) {
        stolenLife += attackerCard.stealLife();
      }

      const defensiveCard = damageDealt.defender;

      report.attack.damages.push(hitDamage(damageDealt));
      report.detonationSteps.push(...detonationSteps(damageDealt));

      if (damageDealt.interceptedFor) {
        report.statusChanges.push({
          kind: StepKind.AttackIntercepted,
          card: defensiveCard.identityInfo,
          protectedCard: damageDealt.interceptedFor.identityInfo,
        });
      }

      report.statusChanges.push(
        ...defenseSteps(damageDealt, (hit) => this.carriersReactions(hit)),
      );
      report.survivedSteps.push(
        ...survivedSteps(damageDealt, this.survivedReactor),
      );

      if (defensiveCard.isDead() && !reportedDeaths.has(defensiveCard)) {
        reportedDeaths.add(defensiveCard);
        this.notifyDeath(defensiveCard, attackerCard);
        report.statusChanges.push(
          deathStep(defensiveCard),
          ...this.deathSkillHandler.drainSteps(),
        );
      } else if (!defensiveCard.isDead()) {
        if (!damageDealt.dodge) {
          defensiveCard.lastAttacker = attackerCard;
          report.statusChanges.push(
            ...this.dispatchDamageReactions(
              defensiveCard,
              attackerCard,
              damageDealt,
            ),
            ...this.dispatchInterception(damageDealt, attackerCard),
          );
        } else {
          defensiveCard.lastDodgedAttacker = attackerCard;
          report.statusChanges.push(
            ...this.dispatchTeamReactions(defensiveCard, attackerCard, [
              `dodge-${defensiveCard.id}`,
            ]),
          );
        }
        report.statusChanges.push(
          ...effectResultsToSteps(attackerCard, damageDealt.effects),
        );
        const reactiveResults = triggerReactiveSkills(
          defensiveCard,
          fightingContextOf(defensiveCard, this.player1, this.player2),
        );
        report.statusChanges.push(
          ...skillResultsToSteps(defensiveCard, reactiveResults),
        );
      }
    });

    if (stolenLife > 0) {
      report.statusChanges.push({
        kind: StepKind.Healing,
        name: attackerCard.lifestealName,
        source: attackerCard.identityInfo,
        heal: [
          {
            target: attackerCard.identityInfo,
            healed: stolenLife,
            remainingHealth: attackerCard.actualHealth,
          },
        ],
        energy: attackerCard.actualEnergy,
      });
    }

    report.statusChanges.push(
      ...this.dispatchAttackEvents(attackResults, attackerCard),
      ...this.dispatchBleedStacksApplied(attackerCard),
      ...this.dispatchPoisonApplied(attackResults, attackerCard),
    );
  }

  /** What the cards that carried a share of the hit did on feeling it. */
  private carriersReactions(hit: AttackResult): Step[] {
    return (hit.damageShared?.shares ?? []).flatMap(({ card }) =>
      skillResultsToSteps(
        card,
        triggerReactiveSkills(
          card,
          fightingContextOf(card, this.player1, this.player2),
        ),
      ),
    );
  }

  /**
   * Tells the defending team an enemy attacked it, then the attacker which
   * card its attack was aimed at, for the skills answering every attack.
   */
  private dispatchAttackEvents(
    attackResults: AttackResult[],
    attackerCard: FightingCard,
  ): Step[] {
    const [primary] = attackResults;
    if (!primary) return [];

    const steps = this.dispatchTeamReactions(primary.defender, attackerCard, [
      ENEMY_ATTACK,
    ]);
    if (attackerCard.isDead()) return steps;

    return [
      ...steps,
      ...this.launchOwnReactions(attackerCard, AFTER_ATTACK, {
        ...fightingContextOf(attackerCard, this.player1, this.player2),
        attackTarget: primary.interceptedFor ?? primary.defender,
      }),
    ];
  }

  /**
   * Tells the attacker how many bleed stacks it has laid so far, for the
   * skills waiting on a running total.
   */
  private dispatchBleedStacksApplied(attackerCard: FightingCard): Step[] {
    if (attackerCard.isDead()) return [];

    return this.launchOwnReactions(
      attackerCard,
      `${BLEED_STACKS_APPLIED}:${attackerCard.bleedStacksApplied}`,
      fightingContextOf(attackerCard, this.player1, this.player2),
    );
  }

  /** Tells the attacker its attack left a poison on somebody. */
  private dispatchPoisonApplied(
    attackResults: AttackResult[],
    attackerCard: FightingCard,
  ): Step[] {
    const poisoned = attackResults.some((result) =>
      result.effects?.some((effect) => effect.type === 'poison'),
    );
    if (!poisoned || attackerCard.isDead()) return [];

    return this.launchOwnReactions(
      attackerCard,
      POISON_APPLIED,
      fightingContextOf(attackerCard, this.player1, this.player2),
    );
  }

  /** The skills one card launches on an event about itself, deaths included. */
  private launchOwnReactions(
    card: FightingCard,
    event: string,
    context: FightingContext,
    endEventProcessor?: EndEventProcessor,
  ): Step[] {
    const reactions = card.launchSkills(event, context);

    return [
      ...skillResultsToSteps(
        card,
        reactions,
        endEventProcessor,
        this.survivedReactor,
      ),
      ...reactiveKillSteps(
        reactions,
        card,
        this.eventBroker,
        this.deathSkillHandler,
      ),
    ];
  }

  /**
   * Fires the reactive events of a landed hit on the damaged card team:
   * `damage-taken-<id>` on every hit, then `ally-health-<id>` for the
   * threshold-based reactions. Both reach the damaged card itself, so a card
   * reacts to its own wounds by monitoring its own id. The hit first ends
   * whatever is bound to `damage-taken-<id>`, telling it the share of max
   * health the hit cost, the shield excluded.
   */
  private dispatchDamageReactions(
    damagedCard: FightingCard,
    attackerCard: FightingCard,
    hit: AttackResult,
  ): Step[] {
    const damageTaken = `damage-taken-${damagedCard.id}`;
    const hitRate =
      (hit.damage - (hit.shieldAbsorbed ?? 0)) / damagedCard.maxHealth;

    return [
      ...(this.endEventProcessor?.processEndEvent(
        damageTaken,
        damagedCard.identityInfo,
        undefined,
        hitRate,
      ) ?? []),
      ...this.dispatchTeamReactions(damagedCard, attackerCard, [
        damageTaken,
        `ally-health-${damagedCard.id}`,
      ]),
    ];
  }

  /** Tells a guardian it took a hit in place of the ally it protects. */
  private dispatchInterception(
    { defender, interceptedFor }: AttackResult,
    attackerCard: FightingCard,
  ): Step[] {
    if (!interceptedFor) return [];

    return this.launchOwnReactions(
      defender,
      ATTACK_INTERCEPTED,
      {
        ...fightingContextOf(defender, this.player1, this.player2),
        lastAttacker: attackerCard,
      },
      this.endEventProcessor,
    );
  }

  /** Fires the events about one card on every playable card of its team. */
  private dispatchTeamReactions(
    card: FightingCard,
    attackerCard: FightingCard,
    events: string[],
  ): Step[] {
    const cardPlayer = this.player1.ownCard(card) ? this.player1 : this.player2;
    const context: FightingContext = {
      sourcePlayer: cardPlayer,
      opponentPlayer: cardPlayer === this.player1 ? this.player2 : this.player1,
      lastAttacker: attackerCard,
    };

    return cardPlayer.playableCards.flatMap((caster) => {
      const reactions = events.flatMap((event) =>
        caster.launchSkills(event, context),
      );
      return [
        ...skillResultsToSteps(
          caster,
          reactions,
          this.endEventProcessor,
          this.survivedReactor,
        ),
        ...reactiveKillSteps(
          reactions,
          caster,
          this.eventBroker,
          this.deathSkillHandler,
        ),
      ];
    });
  }

  private notifyDeath(card: FightingCard, killerCard?: FightingCard): void {
    this.eventBroker.onCardDeath.forEach((subscriber) =>
      subscriber.notifyDeath(card, killerCard),
    );
  }

  private buildDebuffReport(
    source: FightingCard,
    name: string,
    debuffs: DebuffResult[],
  ): DebuffReport {
    return {
      kind: StepKind.Debuff,
      name,
      source: source.identityInfo,
      alterations: debuffs.map((debuffResult) => ({
        target: debuffResult.target,
        kind: debuffResult.alteration.type,
        value: debuffResult.alteration.value,
        remainingTurns: debuffResult.alteration.duration,
      })),
      energy: 0,
    };
  }

  private buildShieldAppliedReport(
    source: FightingCard,
    name: string,
    shieldResults: ShieldResult[],
  ): ShieldAppliedReport {
    return {
      kind: StepKind.ShieldApplied,
      name,
      source: source.identityInfo,
      targets: shieldResults.map((r) => ({
        target: r.target,
        points: r.shield.points,
      })),
    };
  }
}
