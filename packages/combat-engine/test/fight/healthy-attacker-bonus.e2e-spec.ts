import { dummy, hitsOn, useFight } from '../helpers/kit';

const BONUS = { threshold: 0.7, damageType: 'PHYSICAL', multiplier: 1.15 };

const attack = (healthyAttackerBonus: object) => ({
  name: 'Charge',
  damages: [
    { type: 'PHYSICAL', rate: 1 },
    { type: 'EARTH', rate: 1 },
  ],
  targetingStrategy: 'position-based',
  healthyAttackerBonus,
});

// Strikes first, then loses 20% of its health to each answer of the foe
const charger = (skills: object) =>
  dummy('charger', {
    attack: 100,
    health: 100,
    skills: { ...dummy('charger').skills, ...skills },
  });
const foe = dummy('foe', { attack: 20 });

const special = (fields: object) =>
  charger({ special: { name: 'Special', energy: 10, ...fields } });

describe('healthyAttackerBonus through POST /fight', () => {
  const fight = useFight();

  const damagesOf = async (skills: object) =>
    hitsOn(await fight([charger(skills)], [foe]), 'foe').map((h) => h.damage);

  const statusOf = async (card: object) =>
    (await fight.post([card], [foe])).status;

  it('boosts the simple attack until its owner falls to the threshold', async () => {
    const damages = await damagesOf({ simpleAttack: attack(BONUS) });

    expect(damages.slice(0, 3)).toEqual([215, 215, 200]);
  });

  it('boosts every hit of a multiple attack', async () => {
    const damages = await damagesOf({
      simpleAttack: undefined,
      multipleAttack: { ...attack(BONUS), hits: 2 },
    });

    expect(damages.slice(0, 2)).toEqual([215, 215]);
  });

  it('boosts an ATTACK special', async () => {
    const damages = await damagesOf({
      special: { ...attack(BONUS), kind: 'ATTACK', energy: 10 },
    });

    expect(damages.slice(0, 2)).toEqual([100, 215]);
  });

  it('boosts every damage type without damageType', async () => {
    const [first] = await damagesOf({
      simpleAttack: attack({ threshold: 0.7, multiplier: 1.5 }),
    });

    expect(first).toBe(300);
  });

  it.each([
    ['a threshold out of ]0, 1[', { ...BONUS, threshold: 1 }],
    ['no threshold', { multiplier: 1.15 }],
    ['a multiplier that is not positive', { ...BONUS, multiplier: 0 }],
  ])('returns 400 with %s', async (_case, bonus) => {
    expect(await statusOf(charger({ simpleAttack: attack(bonus) }))).toBe(400);
  });

  it('returns 400 on a HEALING special', async () => {
    const healing = special({
      kind: 'HEALING',
      rate: 1,
      targetingStrategy: 'self',
      healthyAttackerBonus: BONUS,
    });

    expect(await statusOf(healing)).toBe(400);
  });

  it('returns 400 on a STANCE special', async () => {
    const stance = special({
      kind: 'STANCE',
      stanceActivation: { name: 'Stance', duration: 1 },
      healthyAttackerBonus: BONUS,
    });

    expect(await statusOf(stance)).toBe(400);
  });
});
