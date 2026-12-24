import {
  actionsOf,
  dummy,
  hitsOn,
  named,
  ofKind,
  useFight,
} from '../helpers/kit';

const base = dummy('x').skills;
const physical = [{ type: 'PHYSICAL', rate: 1 }];
const END = 'transformation-ended';

const patience = (fields: object = {}) => ({
  kind: 'TRANSFORMATION',
  name: 'Pazienza',
  activationEvent: 'turn-start',
  eventOnly: true,
  activationCondition: {
    type: 'health-threshold',
    operator: 'above',
    threshold: 0,
  },
  activationTurn: 6,
  duration: 3,
  stanceActivations: [
    { name: 'patience', duration: 3 },
    { name: 'regeneration', duration: 4 },
  ],
  battlefield: {
    name: 'Marécage',
    duration: 4,
    enemies: { damage: { rate: 0.12, damageType: 'EARTH' } },
  },
  ...fields,
});
const speedUp = (event: string, fields: object = {}) => ({
  kind: 'ALTERATION',
  name: 'Vitesse ascendante',
  polarity: 'buff',
  buffType: 'speed',
  rate: 0.1,
  duration: 0,
  event,
  targetingStrategy: 'self',
  terminationEvent: `${END}-serpent`,
  stackId: 'vitesse',
  maxStacks: 4,
  ...fields,
});
const heal = {
  kind: 'HEALING',
  name: 'Régénération serpentine',
  event: 'turn-end',
  rate: 0.08,
  healBasis: 'target-max-health',
  targetingStrategy: 'self',
  requiresStance: 'regeneration',
};
const finalStrike = {
  kind: 'CONDITIONAL_ATTACK',
  name: 'Frappe finale',
  event: END,
  interval: 1,
  damages: physical,
  targetingStrategy: 'most-poisoned-enemy',
};
const poison = (rate: number) => ({ type: 'POISON', rate, level: 3 });

const serpent = (others: object[], fields: object = {}) =>
  dummy('serpent', {
    attack: 100,
    speed: 100,
    skills: { ...base, others },
    ...fields,
  });
// How many actions of the serpent came before that step, swamp ticks left out
const actionsBefore = (steps: any[], index: number) =>
  actionsOf(steps.slice(0, index), 'serpent').filter(
    (name) => name !== 'Marécage',
  ).length;
const indexOf = (steps: any[], kind: string, name?: string) =>
  steps.findIndex((s) => s.kind === kind && (!name || s.name === name));

describe('A transformation set off by the patience of its owner', () => {
  const fight = useFight();
  const prey = dummy('prey', { attack: 50 });

  describe('activationTurn', () => {
    const startedAfter = async (deck: object[], enemies: object[]) => {
      const steps = await fight(deck, enemies);
      return actionsBefore(steps, indexOf(steps, 'transformation_started'));
    };

    it('starts at its sixth turn, before its action', async () => {
      expect(await startedAfter([serpent([patience()])], [prey])).toBe(5);
    });

    it('starts at once when its turn is the first', async () => {
      const skill = patience({ activationTurn: 1 });

      expect(await startedAfter([serpent([skill])], [prey])).toBe(0);
    });

    it('starts once per fight', async () => {
      const steps = await fight([serpent([patience()])], [prey]);

      expect(ofKind(steps, 'transformation_started')).toHaveLength(1);
    });

    it('counts the turns the card skipped', async () => {
      const freezer = dummy('freezer', {
        speed: 200,
        skills: {
          ...base,
          others: [
            {
              kind: 'AFFLICTION',
              name: 'Gel',
              event: 'fight-start',
              targetingStrategy: 'target-all',
              effect: { type: 'FREEZE', rate: 0, level: 1, duration: 2 },
            },
          ],
        },
      });

      expect(await startedAfter([serpent([patience()])], [freezer])).toBe(3);
    });

    it.each([{ eventOnly: false }, { activationTurn: 0 }])(
      'refuses %p',
      async (fields) => {
        await fight.post([serpent([patience(fields)])], [prey]).expect(400);
      },
    );
  });

  describe('transformation-ended', () => {
    const run = (others: object[], enemies: object[] = [prey]) =>
      fight([serpent([patience(), ...others])], enemies);
    const ramp = [
      speedUp('transformed'),
      speedUp('turn-start', { requiresStance: 'patience' }),
    ];

    it('comes at the end of its fourth turn', async () => {
      const steps = await run([]);

      expect(actionsBefore(steps, indexOf(steps, 'transformation_ended'))).toBe(
        9,
      );
    });

    it('lets the speed grow at each of its turns', async () => {
      const steps = await run(ramp);

      expect(named(steps, 'buff', 'Vitesse ascendante')).toHaveLength(4);
    });

    it('raises the speed once on the turn it starts', async () => {
      const steps = await run(ramp);
      const buffs = steps
        .map((s, index) => ({ s, index }))
        .filter(({ s }) => s.kind === 'buff')
        .map(({ index }) => actionsBefore(steps, index));

      expect(buffs).toEqual([5, 6, 7, 8]);
    });

    it('takes the speed away', async () => {
      const [removed] = ofKind(await run(ramp), 'buff_removed');

      expect(removed.removed.map((r) => r.value)).toEqual([10, 10, 10, 10]);
    });

    it('launches the final strike right after it', async () => {
      const poisoner = serpent([patience(), finalStrike], {
        skills: {
          ...base,
          simpleAttack: { ...base.simpleAttack, effects: [poison(0.1)] },
          others: [patience(), finalStrike],
        },
      });
      const steps = await fight([poisoner], [prey]);

      expect(steps[indexOf(steps, 'transformation_ended') + 1]).toMatchObject({
        kind: 'attack',
        name: 'Frappe finale',
      });
    });

    it('strikes nobody when no enemy is poisoned', async () => {
      const steps = await run([finalStrike]);

      expect(named(steps, 'attack', 'Frappe finale')).toEqual([]);
    });
  });

  it('heals its owner at four turn ends', async () => {
    const wounded = serpent([patience(), heal]);
    const steps = await fight([wounded], [dummy('prey', { attack: 1000 })]);
    const heals = named(steps, 'healing', 'Régénération serpentine');

    expect(heals.map((s) => s.heal[0].healed)).toEqual([800, 800, 800, 800]);
  });

  it('hurts each enemy four times with the swamp', async () => {
    const steps = await fight([serpent([patience()])], [prey]);

    expect(
      hitsOn(named(steps, 'attack', 'Marécage'), 'prey').map((h) => h.damage),
    ).toEqual([12, 12, 12, 12]);
  });

  describe('most-poisoned-enemy', () => {
    const lay = (name: string, targetingStrategy: string, rate: number) => ({
      kind: 'AFFLICTION',
      name,
      event: 'fight-start',
      targetingStrategy,
      effect: poison(rate),
    });
    const strike = { ...finalStrike, event: 'turn-start' };
    const firstTarget = async (others: object[]) => {
      const steps = await fight(
        [serpent([...others, strike])],
        [dummy('a', { health: 9000 }), dummy('b', { health: 8000 })],
      );
      return hitsOn(named(steps, 'attack', 'Frappe finale'), 'a')
        .concat(hitsOn(named(steps, 'attack', 'Frappe finale'), 'b'))
        .map((h) => h.defender.id)[0];
    };

    it('aims at the poison with the most damage left', async () => {
      const weakOnAll = lay('Faible', 'position-based', 0.01);
      const strongOnB = lay('Fort', 'lowest-health-enemy', 0.2);

      expect(await firstTarget([weakOnAll, strongOnB])).toBe('b');
    });

    it('keeps deck order on a tie', async () => {
      expect(await firstTarget([lay('Nuage', 'target-all', 0.1)])).toBe('a');
    });
  });
});
