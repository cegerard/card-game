import { card, dummy, named, useFight } from '../helpers/kit';

// The enemy poisons every card and slows it at each hit: by its second
// action the caster purges itself and its ally.
const purification = (fields: object = {}) => ({
  kind: 'SUPPORT',
  name: 'Purification',
  event: 'next-action',
  targetingStrategy: 'all-owner-cards',
  purge: true,
  ...fields,
});

const caster = (skill: object) =>
  dummy('caster', { skills: { ...dummy('caster').skills, others: [skill] } });

const enemy = dummy('enemy', {
  attack: 10,
  skills: {
    ...dummy('enemy').skills,
    simpleAttack: {
      name: 'Miasme',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      targetingStrategy: 'target-all',
      effects: [
        {
          type: 'POISON',
          rate: 0.5,
          level: 2,
          triggeredDebuff: {
            debuffType: 'speed',
            debuffRate: 0.2,
            duration: 3,
            probability: 1,
          },
        },
      ],
    },
  },
});

describe('SUPPORT purge', () => {
  const fight = useFight();
  const purge = () => fight([caster(purification()), dummy('ally')], [enemy]);

  it('removes the statuses of its targets', async () => {
    const cleansed = named(await purge(), 'effect_cleansed', 'Purification');

    expect(cleansed[1]).toMatchObject({
      card: card('ally'),
      effectType: 'poison',
    });
  });

  it('removes the debuffs of its targets', async () => {
    const steps = await purge();
    const removed = steps.find(
      (s) => s.kind === 'debuff_removed' && s.eventName === 'Purification',
    );

    expect(removed.removed).toEqual([
      { target: card('caster'), kind: 'speed', value: 10 },
      { target: card('ally'), kind: 'speed', value: 10 },
    ]);
  });

  it('refuses a cleanse along a purge', async () => {
    const response = await fight
      .post([caster(purification({ cleanse: 1 }))], [enemy])
      .expect(400);

    expect(response.body.message).toBe(
      'SUPPORT takes a cleanse or a purge, not both',
    );
  });
});
