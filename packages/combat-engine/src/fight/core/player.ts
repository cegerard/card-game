import { FightingCard } from './cards/fighting-card';
import { AuraSkill } from './cards/skills/aura';

export class Player {
  private cards: FightingCard[];
  public name: string;

  constructor(name: string, cards: FightingCard[]) {
    this.name = name;
    this.cards = cards;
    this.cards.forEach((card, index) => card.setOwnerInfo(name, index));
  }

  public get allCards(): FightingCard[] {
    return this.cards.slice();
  }

  public get playableCards(): FightingCard[] {
    return this.cards.filter((card) => !card.isDead());
  }

  public cardPosition(card: FightingCard): number {
    return this.cards.indexOf(card);
  }

  /** Whether both cards stand side by side in the deck, dead or alive. */
  public areAdjacent(card: FightingCard, other: FightingCard): boolean {
    return (
      this.ownCard(card) &&
      this.ownCard(other) &&
      Math.abs(this.cardPosition(card) - this.cardPosition(other)) === 1
    );
  }

  /**
   * The living teammate currently standing in front of that card, if any, as
   * far as the attacker can see it: a concealed guardian shields nobody.
   * Attacks aimed at the card are resolved against the protector instead.
   */
  public protectorOf(
    card: FightingCard,
    attacker: FightingCard,
  ): FightingCard | undefined {
    return this.playableCards.find(
      (teammate) =>
        teammate.isProtecting(card) && teammate.isTargetableBy(attacker),
    );
  }

  /** The auras of the living teammates standing right next to that card. */
  public aurasAround(
    card: FightingCard,
  ): { owner: FightingCard; aura: AuraSkill }[] {
    const position = this.cardPosition(card);

    return [this.cards[position - 1], this.cards[position + 1]]
      .filter((neighbour) => neighbour?.aura && !neighbour.isDead())
      .map((owner) => ({ owner, aura: owner.aura }));
  }

  public ownCard(card: FightingCard): boolean {
    return this.cards.includes(card);
  }

  public status(): number {
    return this.cards.reduce((status, card) => status + card.actualHealth, 0);
  }

  public threeCardsFromCenter(position: number): FightingCard[] {
    const left = this.cards[position - 1];
    const center = this.cards[position];
    const right = this.cards[position + 1];

    return [left, center, right].filter((card) => card);
  }
}
