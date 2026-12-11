import { actionsOf, dummy, useFight } from '../helpers/kit';

// A stance special the leader casts on every second action, for its allies
const leader = (allyBoons: object) =>
  dummy('leader', {
    attack: 85,
    skills: {
      ...dummy('leader').skills,
      special: {
        kind: 'STANCE',
        name: 'Roar',
        energy: 10,
        stanceActivation: { name: 'Roar', duration: 2 },
        allyBoons: {
          targetingStrategy: 'all-allies',
          duration: 2,
          ...allyBoons,
        },
      },
    },
  });

const ally = dummy('ally', {
  attack: 100,
  skills: {
    ...dummy('ally').skills,
    special: {
      kind: 'ATTACK',
      name: 'Blast',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      energy: 40,
      targetingStrategy: 'position-based',
    },
  },
});

const flames = { hitDamage: { rate: 0.6, damageType: 'FIRE' } };

describe('STANCE special allyBoons', () => {
  const fight = useFight();

  it('adds a share of the caster attack to each hit of its allies, more on every cast', async () => {
    const steps = await fight([ally, leader(flames)], [dummy('enemy')]);
    const damages = steps
      .filter((s) => s.kind === 'attack' && s.attacker.id === 'ally')
      .map((s) => s.damages[0].damage);

    expect(damages.slice(0, 5)).toEqual([100, 100, 151, 151, 202]);
  });

  it('lets its allies cast their special for less', async () => {
    const steps = await fight(
      [ally, leader({ energyDiscount: 0.5 })],
      [dummy('enemy')],
    );

    expect(actionsOf(steps, 'ally').indexOf('Blast')).toBe(2);
  });

  it('refuses allyBoons granting nothing', async () => {
    await fight.post([ally, leader({})], [dummy('enemy')]).expect(400);
  });
});
