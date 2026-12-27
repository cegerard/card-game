import { Player } from '../../player';
import { FightingCard } from '../../cards/fighting-card';
import { CardSelector } from './card-selector';
import { Randomizer } from '../../randomizer';

/** A card slowed down to nothing still ends up playing. */
const MINIMUM_SPEED = 1;

/**
 * Each living card fills a gauge at its current speed; the first full one
 * plays, then starts again from empty. A card enters with a random gauge, at
 * the start of the fight as after a revival.
 */
export class SpeedWeightedCardSelector implements CardSelector {
  private readonly gauges = new Map<FightingCard, number>();

  public readonly id = 'speed-weighted';

  constructor(
    private readonly player1: Player,
    private readonly player2: Player,
    private readonly randomizer: Randomizer,
  ) {}

  public nextCards(): FightingCard[] {
    const cards = [
      ...this.player1.playableCards,
      ...this.player2.playableCards,
    ];
    const next = cards.reduce((first, card) =>
      this.timeToFill(card) < this.timeToFill(first) ? card : first,
    );
    const elapsed = this.timeToFill(next);

    cards.forEach((card) =>
      this.gauges.set(card, this.gaugeOf(card) + elapsed * this.speedOf(card)),
    );
    this.gauges.set(next, 0);

    return [next];
  }

  public notifyDeath(card: FightingCard): void {
    this.gauges.delete(card);
  }

  private timeToFill(card: FightingCard): number {
    return (1 - this.gaugeOf(card)) / this.speedOf(card);
  }

  private gaugeOf(card: FightingCard): number {
    if (!this.gauges.has(card)) {
      this.gauges.set(card, this.randomizer.random());
    }
    return this.gauges.get(card)!;
  }

  private speedOf(card: FightingCard): number {
    return Math.max(MINIMUM_SPEED, card.actualSpeed);
  }
}
