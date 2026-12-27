import { dummy, hitsOn, named, ofKind, useFight } from '../helpers/kit';

const base = dummy('serpent').skills;
const physical = [{ type: 'PHYSICAL', rate: 1 }];
const mixed = [...physical, { type: 'WATER', rate: 1 }];

const serpent = (overrides: object, attack: object = {}, others = []) =>
  dummy('serpent', {
    attack: 1,
    speed: 100,
    skills: {
      ...base,
      simpleAttack: { ...base.simpleAttack, name: 'Crocs', ...attack },
      others,
    },
    ...overrides,
  });
const prey = (agility: number, others: object[] = []) =>
  dummy('prey', { agility, skills: { ...base, others } });

describe('Accuracy and dodge mechanics', () => {
  const fight = useFight();

  describe('accuracyRate of a CONDITIONAL_ATTACK', () => {
    const bite = (fields: object = {}) => ({
      kind: 'CONDITIONAL_ATTACK',
      name: 'Morsure',
      event: 'next-action',
      interval: 2,
      targetingStrategy: 'position-based',
      damages: physical,
      accuracyRate: 0.3,
      ...fields,
    });
    const dodges = async (fields: object = {}) => {
      const steps = await fight(
        [serpent({ accuracy: 100 }, {}, [bite(fields)])],
        [prey(120)],
      );
      return ['Crocs', 'Morsure'].map(
        (name) => named(steps, 'attack', name)[0].damages[0].dodge,
      );
    };

    it('lands where the plain attack is dodged', async () => {
      expect(await dodges()).toEqual([true, false]);
    });

    it('holds for a multiple hit attack', async () => {
      expect(await dodges({ hits: 2 })).toEqual([true, false]);
    });

    it('is a share of the base accuracy', async () => {
      expect(await dodges({ accuracyRate: 0.1 })).toEqual([true, true]);
    });

    it('is refused when negative', async () => {
      const attacker = serpent({}, {}, [bite({ accuracyRate: -0.1 })]);

      await fight.post([attacker], [prey(0)]).expect(400);
    });
  });

  describe('DAMAGE_TYPE_AGILITY', () => {
    const coldBlood = {
      kind: 'DAMAGE_TYPE_AGILITY',
      name: 'Sang Froid',
      damageType: 'PHYSICAL',
      rate: 0.15,
    };
    const dodged = async (attack: object) => {
      const steps = await fight(
        [serpent({ accuracy: 110 }, attack)],
        [prey(100, [coldBlood])],
      );
      return hitsOn(steps, 'prey')[0].dodge;
    };

    it('dodges a purely physical attack', async () => {
      expect(await dodged({ damages: physical })).toBe(true);
    });

    it('does not help against a mixed attack', async () => {
      expect(await dodged({ damages: mixed })).toBe(false);
    });

    it.each([{ damageType: undefined }, { rate: 0 }])(
      'refuses %p',
      async (fields) => {
        const target = prey(0, [{ ...coldBlood, ...fields }]);

        await fight.post([serpent({})], [target]).expect(400);
      },
    );
  });

  describe('hitStreak', () => {
    const hitStreak = {
      type: 'accuracy',
      rate: 0.02,
      duration: 1,
      maxStacks: 3,
    };
    const streak = (agility: number, others: object[] = []) =>
      fight(
        [serpent({ accuracy: 100 }, { hitStreak }, others)],
        [prey(agility)],
      );

    it('buffs the attacker after a landed hit', async () => {
      const [buff] = ofKind(await streak(0), 'buff');

      expect(buff).toMatchObject({
        name: 'Crocs',
        alterations: [
          { target: { id: 'serpent' }, kind: 'accuracy', value: 2 },
        ],
      });
    });

    it('stops at its cap and never expires while the hits land', async () => {
      const steps = await streak(0);

      expect([
        ofKind(steps, 'buff').length,
        ofKind(steps, 'buff_expired').length,
      ]).toEqual([3, 0]);
    });

    it('gives nothing on a dodged hit', async () => {
      expect(ofKind(await streak(101), 'buff')).toEqual([]);
    });

    it('is lost after a turn without a landed hit', async () => {
      const pause = {
        kind: 'CONDITIONAL_ATTACK',
        name: 'Pause',
        event: 'next-action',
        interval: 3,
        targetingStrategy: 'position-based',
        damages: physical,
      };
      const [expired] = ofKind(await streak(0, [pause]), 'buff_expired');

      expect(expired.expired).toEqual([
        { kind: 'accuracy', value: 2 },
        { kind: 'accuracy', value: 2 },
      ]);
    });
  });
});
