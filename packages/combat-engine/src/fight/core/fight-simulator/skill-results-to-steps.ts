import type { Step } from '@card-game/shared-types';
import { StepKind } from '@card-game/shared-types';
import { FightingCard } from '../cards/fighting-card';
import {
  AttackSkillResults,
  BuffSkillResults,
  DebuffSkillResults,
  SkillKind,
  SkillResults,
  SupportSkillResults,
  TransformationSkillResults,
} from '../cards/skills/skill';

type AlterationSkillResults =
  BuffSkillResults | DebuffSkillResults | TransformationSkillResults;
import {
  BuffResult,
  DebuffResult,
} from '../cards/@types/action-result/alteration-result';
import { effectResultsToSteps } from './effect-results-to-steps';
import { EndEventProcessor } from './end-event-processor';
import { concealmentStartedReport, revealAttacker } from './concealment-steps';
import { stanceEndedReport, stanceStartedReport } from './stance-steps';
import {
  deathStep,
  defenseSteps,
  executionReactionSteps,
  hitDamage,
  survivedSteps,
  detonationSteps,
} from './hit-steps';
import type { SurvivedReactor } from './survived-reactions';
import { battlefieldStartedSteps } from './battlefield-steps';

export function skillResultsToSteps(
  card: FightingCard,
  skillResults: SkillResults[],
  endEventProcessor?: EndEventProcessor,
  survivedReactor?: SurvivedReactor,
): Step[] {
  const steps: Step[] = [];

  for (const skillResult of skillResults) {
    switch (skillResult.skillKind) {
      case SkillKind.Healing:
        // A heal that reached nobody reports nothing, like an alteration or a
        // shield. Targeting that legitimately comes back empty — a protected
        // ally when no protection runs, a linked ally already dead — would
        // otherwise leave an empty step in the log.
        if (skillResult.results.length === 0) break;

        steps.push({
          kind: StepKind.Healing,
          name: skillResult.name,
          source: card.identityInfo,
          heal: skillResult.results.map((heal) => ({
            target: heal.target,
            healed: heal.healAmount,
            remainingHealth: heal.remainingHealth,
          })),
          energy: card.actualEnergy,
          powerId: skillResult.powerId,
        });
        break;
      case SkillKind.Buff:
      case SkillKind.Debuff:
        pushAlterationStep(
          steps,
          card,
          skillResult.skillKind === SkillKind.Buff
            ? StepKind.Buff
            : StepKind.Debuff,
          skillResult,
        );
        break;
      case SkillKind.Attack: {
        // An attack that struck nobody — a bleed explosion on a board where
        // nothing bleeds — reports nothing, like an empty heal.
        if (skillResult.results.length === 0) break;

        steps.push({
          kind: StepKind.Attack,
          name: skillResult.name,
          attacker: card.identityInfo,
          damages: skillResult.results.map(hitDamage),
          energy: card.actualEnergy,
          powerId: skillResult.powerId,
        });
        if (skillResult.executions) {
          steps.push(
            ...executionReactionSteps(
              card,
              skillResult.executions.name,
              skillResult.executions.results,
              survivedReactor,
            ),
          );
        }
        steps.push(...revealAttacker(card));

        // What happened on the way to the health pool first, then the outcome.
        skillResult.results.forEach((hit) =>
          steps.push(
            ...defenseSteps(hit),
            ...survivedSteps(hit, survivedReactor),
            ...detonationSteps(hit),
            ...(hit.defender.isDead()
              ? [deathStep(hit.defender)]
              : effectResultsToSteps(card, hit.effects)),
          ),
        );

        steps.push(
          ...skillResultsToSteps(card, attackSideResults(card, skillResult)),
        );

        if (skillResult.battlefield) {
          steps.push(...battlefieldStartedSteps(card, skillResult.battlefield));
        }

        if (skillResult.lowHealthDebuff) {
          steps.push(
            ...skillResultsToSteps(card, [
              {
                skillKind: SkillKind.Debuff,
                name: skillResult.lowHealthDebuff.name,
                results: skillResult.lowHealthDebuff.results,
                powerId: skillResult.powerId,
              },
            ]),
          );
        }

        if (skillResult.stanceStarted) {
          steps.push(stanceStartedReport(card, skillResult.stanceStarted));
        }

        if (skillResult.stanceEnded) {
          steps.push(stanceEndedReport(card, skillResult.stanceEnded));
        }

        if (skillResult.splash) {
          steps.push(
            ...skillResultsToSteps(
              card,
              [
                {
                  skillKind: SkillKind.Attack,
                  name: skillResult.splash.name,
                  results: skillResult.splash.results,
                  powerId: skillResult.powerId,
                },
              ],
              undefined,
              survivedReactor,
            ),
          );
        }
        break;
      }
      case SkillKind.TargetingOverride:
        skillResult.results.forEach((report) =>
          steps.push({
            name: skillResult.name,
            ...report,
          }),
        );
        break;
      case SkillKind.Transformation:
        steps.push({
          kind: StepKind.TransformationStarted,
          name: skillResult.name,
          card: card.identityInfo,
          remainingTurns: skillResult.remainingTurns,
        });
        pushAlterationsByPolarity(steps, card, skillResult);
        skillResult.stancesStarted?.forEach((stance) =>
          steps.push(stanceStartedReport(card, stance)),
        );
        skillResult.poisonSurged?.forEach((surged) =>
          steps.push({
            kind: StepKind.StatusChange,
            status: 'poison',
            card: surged.identityInfo,
            stacks: surged.poisonStacks() || undefined,
          }),
        );
        if (skillResult.battlefield) {
          steps.push(...battlefieldStartedSteps(card, skillResult.battlefield));
        }
        break;
      case SkillKind.Support:
        steps.push(...supportSteps(card, skillResult));
        break;
      case SkillKind.Energy:
        if (skillResult.amount === 0) break;

        steps.push({
          kind: StepKind.EnergyGained,
          name: skillResult.name,
          card: card.identityInfo,
          amount: skillResult.amount,
          energy: skillResult.energy,
        });
        break;
      case SkillKind.Empowerment:
        steps.push({
          kind: StepKind.AttackEmpowered,
          name: skillResult.name,
          source: card.identityInfo,
          cards: [card.identityInfo],
        });
        break;
      case SkillKind.Shield:
        if (skillResult.results.length > 0) {
          steps.push({
            kind: StepKind.ShieldApplied,
            name: skillResult.name,
            source: card.identityInfo,
            targets: skillResult.results.map((r) => ({
              target: r.target,
              points: r.shield.points,
            })),
          });
        }
        break;
      case SkillKind.Protection:
        skillResult.results.forEach((result) => {
          steps.push({
            kind: StepKind.ProtectionStarted,
            name: skillResult.name,
            card: card.identityInfo,
            protectedCard: result.protectedCard.identityInfo,
            remainingTurns: result.remainingTurns,
          });
        });
        break;
      case SkillKind.Stance:
        if (!skillResult.stance) break;

        steps.push(stanceStartedReport(card, skillResult.stance));
        pushAlterationsByPolarity(steps, card, {
          ...skillResult,
          results: skillResult.alterations ?? [],
        });
        break;
      case SkillKind.Concealment:
        steps.push(concealmentStartedReport(card, skillResult.concealment));
        if (skillResult.stanceStarted) {
          steps.push(stanceStartedReport(card, skillResult.stanceStarted));
        }
        break;
      case SkillKind.Affliction:
        steps.push(...effectResultsToSteps(card, skillResult.results));
        break;
      case SkillKind.Analysis:
        skillResult.results.forEach(({ target, charges }) =>
          steps.push({
            kind: StepKind.AnalysisCharged,
            name: skillResult.name,
            source: card.identityInfo,
            card: target.identityInfo,
            charges,
          }),
        );
        steps.push(...effectResultsToSteps(card, skillResult.revealed));
        break;
      case SkillKind.BuffTransfer:
        skillResult.results.forEach((result) => {
          steps.push({
            kind: StepKind.BuffTransferred,
            name: skillResult.name,
            source: card.identityInfo,
            target: result.target.identityInfo,
            alterations: result.buffs.map((buff) => ({
              kind: buff.type,
              value: buff.value,
              remainingTurns: buff.duration,
            })),
          });
        });
        break;
      default:
        throw new Error(`Unknown SkillKind: ${(skillResult as any).skillKind}`);
    }

    if (skillResult.followUps) {
      steps.push(
        ...skillResultsToSteps(
          card,
          skillResult.followUps,
          endEventProcessor,
          survivedReactor,
        ),
      );
    }

    if (skillResult.endEvent && endEventProcessor) {
      steps.push(
        ...endEventProcessor.processEndEvent(
          skillResult.endEvent,
          card.identityInfo,
          skillResult.powerId,
        ),
      );
    }
  }

  return steps;
}

function pushAlterationStep(
  steps: Step[],
  card: FightingCard,
  kind: typeof StepKind.Buff | typeof StepKind.Debuff,
  skillResult: AlterationSkillResults,
): void {
  if (skillResult.results.length === 0) return;

  // Without the powerId: a consumer reads it as the end of the whole power.
  const replaced = skillResult.results.flatMap(({ target, replaced = [] }) =>
    replaced.map(({ type, value }) => ({ target, kind: type, value })),
  );
  if (replaced.length > 0) {
    steps.push({
      kind:
        kind === StepKind.Buff ? StepKind.BuffRemoved : StepKind.DebuffRemoved,
      source: card.identityInfo,
      eventName: skillResult.name,
      removed: replaced,
    });
  }

  steps.push({
    kind,
    name: skillResult.name,
    source: card.identityInfo,
    alterations: skillResult.results.map((result) => ({
      target: result.target,
      kind: result.alteration.type,
      value: result.alteration.value,
      remainingTurns: result.alteration.duration,
    })),
    energy: card.actualEnergy,
    powerId: skillResult.powerId,
  });
}

/** The shields, the cleansed statuses, the purged debuffs, then the alterations of a support. */
function supportSteps(
  card: FightingCard,
  { name, powerId, results }: SupportSkillResults,
): Step[] {
  const steps: Step[] = [];
  const shielded = results.filter((r) => r.shield);
  if (shielded.length > 0) {
    steps.push({
      kind: StepKind.ShieldApplied,
      name,
      source: card.identityInfo,
      targets: shielded.map((r) => ({
        target: r.target.identityInfo,
        points: r.shield.points,
      })),
    });
  }
  results.forEach(({ target, cleansed }) =>
    cleansed.forEach((effectType) =>
      steps.push({
        kind: StepKind.EffectCleansed,
        name,
        source: card.identityInfo,
        card: target.identityInfo,
        effectType,
      }),
    ),
  );
  const purged = results.flatMap(({ target, purgedDebuffs }) =>
    purgedDebuffs.map(({ type, value }) => ({
      target: target.identityInfo,
      kind: type,
      value,
    })),
  );
  if (purged.length > 0) {
    steps.push({
      kind: StepKind.DebuffRemoved,
      source: card.identityInfo,
      eventName: name,
      removed: purged,
    });
  }
  pushAlterationsByPolarity(steps, card, {
    name,
    powerId,
    results: results.flatMap((r) => r.alterations),
  });

  return steps;
}

/** One `buff` step for the buffs, then one `debuff` step for the debuffs. */
function pushAlterationsByPolarity(
  steps: Step[],
  card: FightingCard,
  skillResult: {
    name?: string;
    powerId?: string;
    results: (BuffResult | DebuffResult)[];
  },
): void {
  (['buff', 'debuff'] as const).forEach((polarity) =>
    pushAlterationStep(
      steps,
      card,
      polarity === 'buff' ? StepKind.Buff : StepKind.Debuff,
      {
        ...skillResult,
        results: skillResult.results.filter(
          (r) => r.alteration.polarity === polarity,
        ),
      } as AlterationSkillResults,
    ),
  );
}

/**
 * What an attack brought besides its hits, as skill results: the alterations
 * left on the defenders it hit, the energy `attacker` earned.
 */
export function attackSideResults(
  attacker: FightingCard,
  attack: Pick<
    AttackSkillResults,
    'name' | 'hitAlterations' | 'energyGained' | 'powerId'
  >,
): SkillResults[] {
  const { hitAlterations, energyGained, powerId } = attack;

  return [
    ...(hitAlterations
      ? [
          {
            skillKind: SkillKind.Buff as const,
            name: hitAlterations.name,
            results: hitAlterations.buffs,
            powerId,
          },
          {
            skillKind: SkillKind.Debuff as const,
            name: hitAlterations.name,
            results: hitAlterations.debuffs,
            powerId,
          },
        ]
      : []),
    ...(energyGained
      ? [
          {
            skillKind: SkillKind.Energy as const,
            name: attack.name,
            amount: energyGained,
            energy: attacker.actualEnergy,
          },
        ]
      : []),
  ];
}
