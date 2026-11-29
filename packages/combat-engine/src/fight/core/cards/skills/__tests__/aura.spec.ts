import { AuraSkill } from '../aura';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../fighting-card';
import { Player } from '../../../player';
import { CardStatePoisoned } from '../../@types/state/card-state-poisoned';
import { CardStateBurned } from '../../@types/state/card-state-burned';

describe('AuraSkill', () => {
  const flame = (healRate = 0.05) =>
    new AuraSkill('Flamme de Vie', healRate, {
      rate: 0.5,
      statuses: ['poison', 'bleed'],
    });
  let owner: FightingCard;
  let bearer: FightingCard;

  beforeEach(() => {
    owner = createFightingCard({ aura: flame() });
    bearer = createFightingCard({ health: 1000 });
    bearer.addRealDamage(500);
  });

  it('heals a share of the bearer max health', () => {
    expect(flame().heal(owner, bearer)).toEqual({
      name: 'Flamme de Vie',
      source: owner,
      healed: 50,
    });
  });

  it('heals nobody cut off its allies support', () => {
    bearer.blockSupport(2);

    expect(flame().heal(owner, bearer)).toBeUndefined();
  });

  it('heals nobody without a heal rate', () => {
    expect(flame(0).heal(owner, bearer)).toBeUndefined();
  });

  it('heals no dead bearer', () => {
    bearer.addRealDamage(bearer.actualHealth);

    expect(flame().heal(owner, bearer)).toBeUndefined();
  });

  it('reports no heal on a bearer at full health', () => {
    expect(flame().heal(owner, createFightingCard({}))).toBeUndefined();
  });

  it('softens the statuses it names', () => {
    expect(flame().statusDamageRate('bleed')).toBe(0.5);
  });

  it('leaves the other statuses whole', () => {
    expect(flame().statusDamageRate('burn')).toBe(1);
  });

  it('refuses an aura doing nothing', () => {
    expect(() => new AuraSkill('x', 0)).toThrow(
      'An aura needs a heal rate above 0 or a status damage reduction',
    );
  });

  it('refuses a reduction outside ]0, 1]', () => {
    const reduction = { rate: 1.5, statuses: ['poison' as const] };

    expect(() => new AuraSkill('x', 0, reduction)).toThrow(
      'An aura status damage reduction needs a rate in ]0, 1], got 1.5',
    );
  });

  it('refuses to reduce a status dealing no damage over time', () => {
    const reduction = { rate: 0.5, statuses: ['freeze' as const] };

    expect(() => new AuraSkill('x', 0, reduction)).toThrow(
      'An aura only reduces damage-over-time statuses, not: freeze',
    );
  });
});

describe('Player auras around a card', () => {
  const aura = () => new AuraSkill('Flamme de Vie', 0.05);
  const deckAround = (owner: FightingCard) => {
    const cards = [
      createFightingCard({}),
      createFightingCard({}),
      owner,
      createFightingCard({}),
    ];
    return { cards, player: new Player('p1', cards) };
  };

  it('covers the card next to the owner', () => {
    const owner = createFightingCard({ aura: aura() });
    const { cards, player } = deckAround(owner);

    expect(player.aurasAround(cards[3])).toEqual([{ owner, aura: owner.aura }]);
  });

  it('does not reach two places away', () => {
    const { cards, player } = deckAround(createFightingCard({ aura: aura() }));

    expect(player.aurasAround(cards[0])).toEqual([]);
  });

  it('does not cover its owner', () => {
    const owner = createFightingCard({ aura: aura() });
    const { player } = deckAround(owner);

    expect(player.aurasAround(owner)).toEqual([]);
  });

  it('fades with its owner', () => {
    const owner = createFightingCard({ aura: aura() });
    const { cards, player } = deckAround(owner);
    owner.addRealDamage(owner.actualHealth);

    expect(player.aurasAround(cards[1])).toEqual([]);
  });
});

describe('Status ticks under auras', () => {
  const flame = new AuraSkill('Flamme de Vie', 0, {
    rate: 0.5,
    statuses: ['poison'],
  });
  const poisoned = () => {
    const card = createFightingCard({ health: 1000, resistance: 0 });
    card.setState(new CardStatePoisoned(1, 3, 40));
    return card;
  };

  it('softens a named status tick', () => {
    expect(poisoned().applyStateEffects([flame])[0].damage).toBe(20);
  });

  it('multiplies the reductions of two auras', () => {
    expect(poisoned().applyStateEffects([flame, flame])[0].damage).toBe(10);
  });

  it('leaves a status the aura does not name whole', () => {
    const card = createFightingCard({ health: 1000, resistance: 0 });
    card.setState(new CardStateBurned(1, 3, 40));

    expect(card.applyStateEffects([flame])[0].damage).toBe(40);
  });
});
