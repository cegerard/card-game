import { dummy, named, ofKind, rolling, useFight } from '../helpers/kit';

const base = dummy('x').skills;
const poison = (level: number, fields: object = {}) => ({
  type: 'POISON',
  rate: 0.08,
  level,
  ...fields,
});
const mist = {
  kind: 'STANCE',
  name: 'Brume Venimeuse',
  event: 'poison-applied',
  stanceActivation: { name: 'brume', duration: 2 },
};
const fumes = (fields: object = {}) => ({
  kind: 'AFFLICTION',
  name: 'Vapeurs',
  event: 'enemy-turn-start',
  targetingStrategy: 'line-three',
  requiresStance: 'brume',
  effect: poison(1, { probability: 0.2 }),
  ...fields,
});
// Its only poison comes from a bite every third turn, on the card facing it.
const bite = (fields: object = {}) => ({
  kind: 'CONDITIONAL_ATTACK',
  name: 'Morsure',
  event: 'next-action',
  interval: 3,
  targetingStrategy: 'position-based',
  damages: [{ type: 'PHYSICAL', rate: 1 }],
  effect: poison(1),
  ...fields,
});
const serpent = (others: object[]) =>
  dummy('serpent', { attack: 100, speed: 100, skills: { ...base, others } });

const poisonedIds = (steps: any[]) =>
  ofKind(steps, 'status_change')
    .filter((s) => s.status === 'poison')
    .map((s) => s.card.id);
const between = (steps: any[], from: string, to: string) => {
  const start = steps.findIndex((s) => s.kind === from);
  return steps.slice(
    start,
    steps.findIndex((s, i) => i > start && s.kind === to),
  );
};

describe('Poison mist', () => {
  const fight = useFight();
  const prey = dummy('prey');

  describe('poison-applied', () => {
    it('opens the mist right after the poison', async () => {
      const steps = await fight([serpent([bite(), mist])], [prey]);
      const poisoned = steps.findIndex((s) => s.status === 'poison');

      expect(steps[poisoned + 1]).toMatchObject({
        kind: 'stance_started',
        name: 'brume',
        remainingTurns: 2,
      });
    });

    it('fires once for an attack poisoning several cards', async () => {
      const wide = bite({ targetingStrategy: 'target-all' });
      const steps = await fight([serpent([wide, mist])], [prey, dummy('b')]);
      const bites = named(steps, 'attack', 'Morsure').length;

      expect(ofKind(steps, 'stance_started')).toHaveLength(bites);
    });

    it('stays silent when the poison is refused', async () => {
      const immune = dummy('prey', {
        skills: {
          ...base,
          others: [
            { kind: 'STATUS_IMMUNITY', name: 'Sang', statuses: ['poison'] },
          ],
        },
      });
      const steps = await fight([serpent([bite(), mist])], [immune]);

      expect(ofKind(steps, 'stance_started')).toEqual([]);
    });
  });

  describe('enemy-turn-start', () => {
    const inMist = async () => {
      rolling(0.1);
      const steps = await fight([serpent([bite(), mist, fumes()])], [prey]);
      return between(steps, 'stance_started', 'stance_ended');
    };

    // Its neighbour, not the bitten card: a running poison keeps out another
    // one of its level.
    it('reaches an enemy at each of its two turns in the mist', async () => {
      rolling(0.1);
      const steps = await fight(
        [serpent([bite(), mist, fumes()]), dummy('ally')],
        [prey, dummy('neighbour')],
      );
      const poisoned = poisonedIds(
        between(steps, 'stance_started', 'stance_ended'),
      );

      expect(poisoned.filter((id) => id === 'neighbour')).toHaveLength(2);
    });

    it('leaves the running poison of the bitten enemy alone', async () => {
      expect(poisonedIds(await inMist())).toEqual(['prey']);
    });

    it('lays the poison before the enemy acts', async () => {
      const steps = await inMist();
      const poisoned = steps.findIndex((s) => s.status === 'poison');

      expect(steps[poisoned + 1]).toMatchObject({
        kind: 'attack',
        attacker: { id: 'prey' },
      });
    });

    it('does not renew the mist with its own poison', async () => {
      expect(ofKind(await inMist(), 'stance_started')).toHaveLength(1);
    });

    it('spares the enemy when its roll fails', async () => {
      rolling(0.2);
      const steps = await fight([serpent([bite(), mist, fumes()])], [prey]);

      expect(
        poisonedIds(between(steps, 'stance_started', 'stance_ended')),
      ).toEqual([]);
    });

    it('reaches the enemy starting its turn, among the three in front', async () => {
      rolling(0.1);
      const deck = ['a', 'b', 'c'].map((id) => dummy(id));
      const always = fumes({ requiresStance: undefined });
      const steps = await fight([serpent([always])], deck);

      expect(new Set(poisonedIds(steps))).toEqual(new Set(['a', 'b']));
    });

    it('poisons nobody else than the card whose turn starts', async () => {
      rolling(0.1);
      const always = fumes({ requiresStance: undefined });
      const steps = await fight([serpent([always])], [prey, dummy('b')]);
      const first = steps.findIndex((s) => s.status === 'poison');

      expect([steps[first].card.id, steps[first + 1].attacker.id]).toEqual([
        'prey',
        'prey',
      ]);
    });

    it('is refused on another kind', async () => {
      const skill = bite({ event: 'enemy-turn-start' });
      const { body } = await fight.post([serpent([skill])], [prey]).expect(400);

      expect(body.message).toBe(
        'CONDITIONAL_ATTACK skill cannot use the enemy-turn-start event',
      );
    });
  });
});
