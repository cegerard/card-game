import { dummy, named, rolling, useFight } from '../helpers/kit';

const fracture = (rate: number, extra: object = {}) => [
  {
    type: 'defense',
    rate,
    duration: 5,
    polarity: 'debuff',
    exclusiveId: 'fracture',
    ...extra,
  },
];

const attack = (name: string, hitAlterations: object[]) => ({
  name,
  damages: [{ type: 'PHYSICAL', rate: 1 }],
  targetingStrategy: 'position-based',
  hitAlterations,
});

// Charges on turns 1 and 3, stomps on turn 2
const breaker = (charge: object[], stomp = fracture(0.2)) =>
  dummy('breaker', {
    skills: {
      ...dummy('breaker').skills,
      simpleAttack: attack('Charge', charge),
      others: [
        {
          ...attack('Stomp', stomp),
          kind: 'CONDITIONAL_ATTACK',
          event: 'next-action',
          interval: 2,
        },
      ],
    },
  });
const foe = dummy('foe', { defense: 100 });

describe('hitAlterations probability and exclusiveId through POST /fight', () => {
  const fight = useFight();

  // Each defense change of the foe over the three first turns
  const changes = async (charge: object[], stomp?: object[]) => {
    const steps = await fight([breaker(charge, stomp)], [foe]);
    const secondStomp = steps.indexOf(named(steps, 'attack', 'Stomp')[1]);

    return steps
      .slice(0, secondStomp)
      .flatMap((s) =>
        (s.alterations ?? s.removed ?? []).map((a) => [s.kind, a.value]),
      );
  };

  it('replaces the weaker one, then refuses it', async () => {
    expect(await changes(fracture(0.1))).toEqual([
      ['debuff', 10],
      ['debuff_removed', 10],
      ['debuff', 20],
    ]);
  });

  it('names the attack that replaced the alteration', async () => {
    const steps = await fight([breaker(fracture(0.1))], [foe]);

    expect(steps.find((s) => s.kind === 'debuff_removed').eventName).toBe(
      'Stomp',
    );
  });

  it('lays nothing on a failed roll', async () => {
    rolling(0.5);

    expect(await changes(fracture(0.1, { probability: 0.3 }))).toEqual([
      ['debuff', 20],
    ]);
  });

  it.each([
    ['a probability above 1', { probability: 1.5 }],
    ['an empty exclusiveId', { exclusiveId: '' }],
  ])('returns 400 with %s', async (_case, extra) => {
    const card = breaker(fracture(0.1, extra));

    expect((await fight.post([card], [foe])).status).toBe(400);
  });
});
