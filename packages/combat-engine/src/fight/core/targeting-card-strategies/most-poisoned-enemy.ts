import { FightingCard } from '../cards/fighting-card';
import { Player } from '../player';
import { TargetingCardStrategy } from './targeting-card-strategy';

/**
 * Targets the targetable enemy whose poison still has the most damage to
 * deal; ties keep deck order, and nobody is targeted without a poison.
 */
export class MostPoisonedEnemyStrategy implements TargetingCardStrategy {
  public readonly id = 'most-poisoned-enemy';

  targetedCards(
    attackingCard: FightingCard,
    _attackingPlayer: Player,
    defendingPlayer: Player,
  ): FightingCard[] {
    const target = defendingPlayer.playableCards
      .filter((card) => card.isPoisoned && card.isTargetableBy(attackingCard))
      .reduce<FightingCard | undefined>(
        (most, card) =>
          !most || card.pendingPoisonDamage > most.pendingPoisonDamage
            ? card
            : most,
        undefined,
      );

    return target ? [target] : [];
  }
}
