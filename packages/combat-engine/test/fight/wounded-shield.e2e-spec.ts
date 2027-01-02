import { dummy, named, useFight } from '../helpers/kit';

const shield = (woundedRate?: number) => ({
  rate: 0.25,
  duration: 2,
  targetingStrategy: 'all-owner-cards',
  woundedRate,
});

const guardian = (special: object) =>
  dummy('guardian', {
    skills: {
      ...dummy('guardian').skills,
      special: {
        ...dummy('guardian').skills.special,
        name: 'Quake',
        energy: 10,
        ...special,
      },
    },
  });

// Hits every card for the same damage, so the less health, the more wounded
const foe = dummy('foe', {
  attack: 100,
  skills: {
    ...dummy('foe').skills,
    simpleAttack: {
      name: 'Wave',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      targetingStrategy: 'target-all',
    },
  },
});

const deck = (special: object) => [
  guardian(special),
  dummy('frail', { health: 1000 }),
  dummy('equal'),
  dummy('sturdy', { health: 20000 }),
];

describe('shieldApplication woundedRate through POST /fight', () => {
  const fight = useFight();

  const points = async (special: object) => {
    const steps = await fight(deck(special), [foe]);

    return Object.fromEntries(
      named(steps, 'shield_applied', 'Quake')[0].targets.map((t) => [
        t.target.id,
        t.points,
      ]),
    );
  };

  it('raises the shield of the allies worse off than the caster', async () => {
    expect(await points({ shieldApplication: shield(0.4) })).toEqual({
      guardian: 2500,
      frail: 400,
      equal: 2500,
      sturdy: 5000,
    });
  });

  it('works on a STANCE special too', async () => {
    const stance = {
      kind: 'STANCE',
      damages: undefined,
      targetingStrategy: undefined,
      stanceActivation: { name: 'Anchor', duration: 1 },
      shieldApplication: shield(0.4),
    };

    expect((await points(stance)).frail).toBe(400);
  });

  it.each([0, -0.4])('returns 400 with a woundedRate of %s', async (rate) => {
    const cards = deck({ shieldApplication: shield(rate) });

    expect((await fight.post(cards, [foe])).status).toBe(400);
  });
});
