import { FightingCard } from '../../fighting-card';
import { FightingContext } from '../fighting-context';
import { TargetingCardStrategy } from '../../../targeting-card-strategies/targeting-card-strategy';
import { ShieldResult } from '../action-result/shield-result';

/**
 * The shield a special lays besides its primary action, on its own targets
 * unless the special hands over the targets of that action instead. A target
 * with a smaller share of its health left than the caster gets `woundedRate`
 * instead of `rate`, when there is one.
 */
export class ShieldApplication {
  constructor(
    public readonly rate: number,
    public readonly duration: number,
    public readonly targetingStrategy: TargetingCardStrategy,
    private readonly woundedRate?: number,
  ) {}

  public apply(
    source: FightingCard,
    context: FightingContext,
    primaryTargets?: FightingCard[],
  ): ShieldResult[] {
    return this.targetsOf(source, context, primaryTargets).map((target) => ({
      target: target.identityInfo,
      shield: target.applyShield(this.rateFor(target, source), this.duration),
    }));
  }

  public targetsOf(
    source: FightingCard,
    context: FightingContext,
    primaryTargets?: FightingCard[],
  ): FightingCard[] {
    if (primaryTargets) {
      return primaryTargets;
    }

    return this.targetingStrategy.targetedCards(
      source,
      context.sourcePlayer,
      context.opponentPlayer,
    );
  }

  private rateFor(target: FightingCard, source: FightingCard): number {
    return target.healthRatio < source.healthRatio
      ? (this.woundedRate ?? this.rate)
      : this.rate;
  }
}
