import {
  card,
  dummy,
  hitsOn,
  named,
  ofKind,
  rolling,
  statusTicks,
  useFight,
} from '../helpers/kit';

const base = dummy('serpent').skills;
const physical = (rate: number) => [{ type: 'PHYSICAL', rate }];
const levelPoison = (level: number, fields: object = {}) => ({
  type: 'POISON',
  rate: 0.1,
  level,
  ...fields,
});
const stackedPoison = {
  type: 'POISON',
  rate: 0.03,
  basis: 'target-max-health',
  duration: 3,
  maxStacks: 3,
  stackMultiplier: 2,
};

const serpent = (attack: object, others: object[] = []) =>
  dummy('serpent', {
    attack: 100,
    speed: 100,
    skills: {
      ...base,
      simpleAttack: { ...base.simpleAttack, ...attack },
      others,
    },
  });

const bite = (fields: object = {}) => ({
  kind: 'CONDITIONAL_ATTACK',
  name: 'Morsure',
  event: 'next-action',
  interval: 2,
  targetingStrategy: 'position-based',
  damages: physical(1),
  poisonedTargetEnergy: 20,
  ...fields,
});

const pazienza = {
  kind: 'TRANSFORMATION',
  name: 'Pazienza',
  duration: 4,
  activationCondition: {
    type: 'health-threshold',
    operator: 'above',
    threshold: 0,
  },
  activationEvent: 'after-attack',
  eventOnly: true,
  poisonPeak: { rate: 0.25 },
};

describe('Poison mechanics', () => {
  const fight = useFight();
  const prey = dummy('prey');

  describe('poisonedTargetBonus', () => {
    const damages = async (attack: object) =>
      hitsOn(await fight([serpent(attack)], [prey]), 'prey')
        .slice(0, 2)
        .map((hit) => hit.damage);

    it('boosts the attack once the target is poisoned', async () => {
      const attack = {
        effects: [levelPoison(3)],
        poisonedTargetBonus: { multiplier: 1.4 },
      };

      expect(await damages(attack)).toEqual([100, 140]);
    });

    it('is refused on a HEALING special', async () => {
      const special = {
        kind: 'HEALING',
        name: 'Soin',
        rate: 1,
        energy: 10,
        targetingStrategy: 'self',
        poisonedTargetBonus: { multiplier: 1.4 },
      };
      const healer = dummy('healer', { skills: { ...base, special } });

      await fight.post([healer], [prey]).expect(400);
    });
  });

  describe('poisonedTargetEnergy', () => {
    const gains = async (attack: object, target = prey) =>
      named(
        await fight([serpent(attack, [bite()])], [target]),
        'energy_gained',
        'Morsure',
      );

    it('feeds the attacker on a poisoned target', async () => {
      const [gain] = await gains({ effects: [levelPoison(3)] });

      // One attack, then the bite: 10 + 10 for the actions, 20 for the poison
      expect(gain).toMatchObject({ amount: 20, energy: 40 });
    });

    it('gives nothing on a healthy target', async () => {
      expect(await gains({})).toEqual([]);
    });

    it('ignores the poison the attack itself lays', async () => {
      const skill = bite({ interval: 100, effect: levelPoison(1) });
      const steps = await fight(
        [serpent({}, [{ ...skill, event: 'turn-start', interval: 3 }])],
        [prey],
      );

      expect(ofKind(steps, 'energy_gained')).toEqual([]);
    });

    it('is reported by a turn-start attack too', async () => {
      const steps = await fight(
        [
          serpent({ effects: [levelPoison(3)] }, [
            bite({ event: 'turn-start' }),
          ]),
        ],
        [prey],
      );

      expect(named(steps, 'energy_gained', 'Morsure')[0].energy).toBe(30);
    });

    it('is refused on another kind', async () => {
      const skill = { ...pazienza, poisonedTargetEnergy: 20 };

      await fight.post([serpent({}, [skill])], [prey]).expect(400);
    });
  });

  describe('poisonPeak', () => {
    const peak = async (effect: object) => {
      const steps = await fight(
        [serpent({ effects: [effect] }, [pazienza])],
        [prey],
      );
      return ofKind(steps, 'state_effect')[0];
    };

    it('raises a level poison to level 3 for 5 turns', async () => {
      expect(await peak(levelPoison(1))).toMatchObject({
        damage: 25,
        remainingTurns: 4,
      });
    });

    it('never weakens a poison', async () => {
      expect((await peak(levelPoison(1, { rate: 0.5 }))).damage).toBe(50);
    });

    it('raises a stacked poison to 3 stacks for 5 turns', async () => {
      expect(await peak(stackedPoison)).toMatchObject({
        damage: 1200,
        remainingStacks: 3,
        remainingTurns: 4,
      });
    });

    it('touches the poisoned allies too', async () => {
      const viper = dummy('viper', {
        speed: 200,
        skills: {
          ...base,
          simpleAttack: {
            ...base.simpleAttack,
            effects: [levelPoison(1)],
          },
        },
      });
      const steps = await fight([serpent({}, [pazienza])], [viper]);

      expect(statusTicks(steps, 'poison', 'serpent')).toHaveLength(5);
    });

    it('is refused on another kind', async () => {
      const skill = bite({ poisonPeak: { rate: 0.25 } });

      await fight.post([serpent({}, [skill])], [prey]).expect(400);
    });
  });

  describe('STATUS_IMMUNITY', () => {
    const immune = (statuses: string[]) =>
      dummy('prey', {
        skills: {
          ...base,
          others: [{ kind: 'STATUS_IMMUNITY', name: 'Sang Froid', statuses }],
        },
      });
    const attack = {
      effects: [levelPoison(1), { type: 'BURN', rate: 0.1, level: 1 }],
    };

    it('refuses only the status it names', async () => {
      const steps = await fight([serpent(attack)], [immune(['poison'])]);
      const laid = ofKind(steps, 'status_change').map((s) => s.status);

      expect(new Set(laid)).toEqual(new Set(['burn']));
    });

    it('refuses an unknown status', async () => {
      await fight.post([serpent({})], [immune(['mud'])]).expect(400);
    });

    it('requires its statuses', async () => {
      await fight.post([serpent({})], [immune([])]).expect(400);
    });
  });

  describe('cleanseLock', () => {
    const purifier = dummy('prey', {
      skills: {
        ...base,
        others: [
          {
            kind: 'SUPPORT',
            name: 'Purification',
            event: 'turn-start',
            targetingStrategy: 'self',
            purge: true,
          },
        ],
      },
    });
    const ticksBeforePurge = async (cleanseLock?: object) => {
      const attack = { effects: [levelPoison(3, { cleanseLock })] };
      const steps = await fight([serpent(attack)], [purifier]);
      const purged = steps.findIndex((s) => s.kind === 'effect_cleansed');
      return ofKind(steps.slice(0, purged), 'state_effect').length;
    };

    it('lets a poison without lock be purged at once', async () => {
      expect(await ticksBeforePurge()).toBe(0);
    });

    it('keeps the poison from a purge for its turns', async () => {
      expect(await ticksBeforePurge({ turns: 2 })).toBe(2);
    });

    it('does not hold when its roll fails', async () => {
      rolling(0.7);

      expect(await ticksBeforePurge({ turns: 2, probability: 0.65 })).toBe(0);
    });
  });

  it.each(['poisonedExtraTurns', 'cleanseLock'])(
    'refuses %s on a stacked poison',
    async (field) => {
      const value = field === 'cleanseLock' ? { turns: 2 } : 1;
      const attack = { effects: [{ ...stackedPoison, [field]: value }] };

      await fight.post([serpent(attack)], [prey]).expect(400);
    },
  );

  it('prolongs the poison of a target already poisoned', async () => {
    const attack = { effects: [levelPoison(3, { poisonedExtraTurns: 1 })] };
    const steps = await fight([serpent(attack)], [prey]);
    const left = ofKind(steps, 'state_effect').map((s) => s.remainingTurns);

    // Each hit gives back the turn the tick takes
    expect(left.slice(0, 3)).toEqual([4, 4, 4]);
  });

  it('reports the prolonged poison', async () => {
    const attack = { effects: [levelPoison(3, { poisonedExtraTurns: 1 })] };
    const steps = await fight([serpent(attack)], [prey]);

    expect(ofKind(steps, 'status_change')[1]).toEqual({
      kind: 'status_change',
      card: card('prey'),
      status: 'poison',
    });
  });
});
