import { FightingCard } from '../fighting-card';
import { round2 } from '../../../tools/round';
import { FightingContext } from '../@types/fighting-context';
import { TargetingCardStrategy } from '../../targeting-card-strategies/targeting-card-strategy';
import { HealthThresholdCondition } from '../@types/skill-activation-conditions/health-threshold-condition';
import { Alteration } from '../@types/alteration/alteration';
import {
  BuffResult,
  DebuffResult,
} from '../@types/action-result/alteration-result';
import { HealthReactiveSkill } from './reactive-skill';
import { SkillKind, TransformationSkillResults } from './skill';
import { StanceActivation } from '../@types/stance/stance';
import { Trigger } from '../../trigger/trigger';
import { TRANSFORMED } from '../../trigger/transformed';
import { Battlefield } from '../@types/battlefield/battlefield';
import { isActivatableTrigger } from '../../trigger/activatable-trigger';

export type TransformationConfig = {
  name: string;
  activationCondition: HealthThresholdCondition;
  duration: number;
  alterations?: Alteration[];
  lifestealRate?: number;
  statusImmunity?: boolean;
  endCostRate?: number;
  /** Stances opened on the owner for their own durations. */
  stanceActivations?: StanceActivation[];
  /** Raises every stacked poison on the board and multiplies its damage. */
  poisonSurge?: { stacks: number; damageMultiplier: number };
  /**
   * Brings every poison on the board to its highest level and restarts it; a
   * level poison then deals `rate` of the owner attack at least.
   */
  poisonPeak?: { rate: number };
  /** An event that also sets it off, once per fight like the threshold. */
  activationTrigger?: Trigger;
  /** Multiplies what a critical hit of the owner deals by `1 + rate`. */
  criticalDamageRate?: number;
  /** A battlefield laid for both sides when it starts. */
  battlefield?: Battlefield;
  /**
   * Only `activationTrigger` sets it off: `activationCondition` no longer
   * reacts to the owner health, it gates the event on it instead.
   */
  eventOnly?: boolean;
  /** First turn of the owner `activationTrigger` can set it off, with `eventOnly`. */
  activationTurn?: number;
};

/**
 * One-shot health-reactive transformation: when the card health ratio crosses
 * the activation threshold, or its activation event fires, it applies its
 * alterations and turns on the transformation perks for a number of turns.
 * Never fires twice in a fight. Once started, the owner hears `transformed`.
 */
export class TransformationSkill implements HealthReactiveSkill {
  public readonly id = 'transformation-skill';
  public readonly name: string;
  public readonly isHealthReactive = true as const;
  public readonly ownerHealthCondition?: HealthThresholdCondition;
  public readonly fromTurn?: number;
  private consumed = false;

  constructor(private readonly config: TransformationConfig) {
    this.name = config.name;
    if (config.eventOnly && !config.activationTrigger) {
      throw new Error('TRANSFORMATION eventOnly needs an activationEvent');
    }
    if (config.activationTurn !== undefined && !config.eventOnly) {
      throw new Error('TRANSFORMATION activationTurn needs eventOnly');
    }
    this.fromTurn = config.activationTurn;
    if (config.eventOnly) {
      this.ownerHealthCondition = config.activationCondition;
    }
  }

  onHealthChanged(card: FightingCard): boolean {
    if (this.consumed || this.config.eventOnly) return false;

    return this.config.activationCondition.evaluate(card);
  }

  launch(
    source: FightingCard,
    context: FightingContext,
    _targetingOverride?: TargetingCardStrategy,
  ): TransformationSkillResults {
    this.consumed = true;
    source.startTransformation(
      this.name,
      this.config.duration,
      this.config.endCostRate,
      this.config.criticalDamageRate,
    );

    if (this.config.lifestealRate) {
      source.applyLifesteal(
        this.name,
        this.config.lifestealRate,
        this.config.duration,
      );
    }

    if (this.config.statusImmunity) {
      source.applyStatusImmunity(this.config.duration);
    }

    const results = (this.config.alterations ?? []).flatMap(
      (alteration) =>
        alteration.apply(source, context) as (BuffResult | DebuffResult)[],
    );

    const stancesStarted = (this.config.stanceActivations ?? []).map(
      (activation) => source.activateStance(activation),
    );
    const poisonSurged = this.raisePoisons(source, context);
    const battlefield = this.config.battlefield?.deploy(source, context);
    const followUps = source.launchSkills(TRANSFORMED, context);

    return {
      skillKind: SkillKind.Transformation,
      results,
      stancesStarted,
      poisonSurged,
      battlefield,
      name: this.name,
      remainingTurns: this.config.duration,
      followUps: followUps.length > 0 ? followUps : undefined,
    };
  }

  isTriggered(triggerName: string): boolean {
    return (
      !this.consumed &&
      (this.config.activationTrigger?.isTriggered(triggerName) ?? false)
    );
  }

  /** Lets a stateful activation event, such as an ally falling low, follow the board. */
  activate(triggerId: string, context: FightingContext): void {
    const trigger = this.config.activationTrigger;
    if (trigger && isActivatableTrigger(trigger)) {
      trigger.activate(triggerId, context);
    }
  }

  private raisePoisons(
    source: FightingCard,
    context: FightingContext,
  ): FightingCard[] {
    const { poisonSurge: surge, poisonPeak: peak } = this.config;
    if (!surge && !peak) return [];

    const peakDamage = round2(source.attackPower(context) * (peak?.rate ?? 0));

    return [
      ...context.sourcePlayer.playableCards,
      ...context.opponentPlayer.playableCards,
    ].filter((card) => {
      const surged =
        surge && card.surgePoison(surge.stacks, surge.damageMultiplier);
      const peaked = peak && card.peakPoison(peakDamage);
      return surged || peaked;
    });
  }
}
