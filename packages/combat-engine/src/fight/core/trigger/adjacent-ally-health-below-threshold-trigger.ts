import { FightingCard } from '../cards/fighting-card';
import { FightingContext } from '../cards/@types/fighting-context';
import { AnyAllyHealthBelowThresholdTrigger } from './any-ally-health-below-threshold-trigger';

/**
 * `AnyAllyHealthBelowThresholdTrigger` narrowed to the two allies standing
 * next to the owner in the deck. Positions are fixed: a dead neighbour keeps
 * its place, the card behind it does not move up.
 */
export class AdjacentAllyHealthBelowThresholdTrigger extends AnyAllyHealthBelowThresholdTrigger {
  public readonly id = 'adjacent-ally-health-below-threshold';

  protected watches(ally: FightingCard, context: FightingContext): boolean {
    const owner = context.sourcePlayer.allCards.find(
      (c) => c.id === this.ownerId,
    );

    return !!owner && context.sourcePlayer.areAdjacent(owner, ally);
  }
}
