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
const alteration = { type: 'attack', rate: 0.1, duration: 2, polarity: 'buff' };
const supporter = (supportAlteration: object) =>
  dummy('supporter', {
    skills: {
      ...dummy('supporter').skills,
      others: [
        {
          kind: 'SUPPORT',
          name: 'Aid',
          event: 'turn-end',
          targetingStrategy: 'self',
          alterations: [supportAlteration],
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

  it('reports only the last tier when one attack lays two', async () => {
    const tiers = [...fracture(0.05), ...fracture(0.1)];

    expect(await changes(tiers)).toEqual([
      ['debuff', 10],
      ['debuff_removed', 10],
      ['debuff', 20],
    ]);
  });

  it('removes the former alteration once under two tiers', async () => {
    const tiers = [...fracture(0.15), ...fracture(0.2)];

    expect(await changes(fracture(0.1), tiers)).toEqual([
      ['debuff', 10],
      ['debuff_removed', 10],
      ['debuff', 20],
    ]);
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

  it.each([{ probability: 0.5 }, { exclusiveId: 'fracture' }])(
    'returns 400 with %j on a SUPPORT alteration',
    async (extra) => {
      const support = supporter({ ...alteration, ...extra });

      expect((await fight.post([support], [foe])).status).toBe(400);
    },
  );

  it('still accepts a plain SUPPORT alteration', async () => {
    const response = await fight.post([supporter(alteration)], [foe]);

    expect(response.status).toBe(200);
  });
});
