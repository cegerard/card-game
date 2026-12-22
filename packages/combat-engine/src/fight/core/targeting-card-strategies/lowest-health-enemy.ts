import { FightingCard } from '../cards/fighting-card';
import { Player } from '../player';
import { TargetingCardStrategy } from './targeting-card-strategy';

/**
 * Targets the targetable enemy with the fewest health points (not the
 * lowest ratio); ties keep deck order.
 */
export class LowestHealthEnemyStrategy implements TargetingCardStrategy {
  public readonly id = 'lowest-health-enemy';

  targetedCards(
    attackingCard: FightingCard,
    _attackingPlayer: Player,
    defendingPlayer: Player,
  ): FightingCard[] {
    const target = defendingPlayer.playableCards
      .filter((card) => card.isTargetableBy(attackingCard))
      .reduce<FightingCard | undefined>(
        (lowest, card) =>
          !lowest || card.actualHealth < lowest.actualHealth ? card : lowest,
        undefined,
      );

    return target ? [target] : [];
  }
}
