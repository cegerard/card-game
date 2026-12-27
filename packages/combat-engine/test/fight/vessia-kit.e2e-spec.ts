import {
  actionsOf,
  alteration,
  alterationsOf,
  card,
  dummy,
  hitsOn,
  named,
  ofKind,
  positionsOf,
  rolling,
  rosterCard,
  statusTicks,
  useFight,
} from '../helpers/kit';

const FANGS = 'Crocs Boueux';
const EMBRACE = 'Étreinte du Serpent des Marais';
const SNAKE_MARK = 'Marque du serpent';
const COLD_BLOOD = 'Sang Froid';
const COLD_BLOOD_DODGE = 'Sang Froid - Esquive';
const MIST = 'Brume Venimeuse';
const FUMES = 'Brume Venimeuse - Vapeurs';
const BITE = 'Morsure Fulgurante';
const PATIENCE = 'Pazienza Mortale';
const SWAMP = 'Marécage empoisonné';
const SPEED_RISE = 'Pazienza Mortale - Vitesse ascendante';
const SNAKE_HEAL = 'Pazienza Mortale - Régénération serpentine';
const FINAL_BITE = 'Pazienza Mortale - Frappe finale';

const vessia = rosterCard('vessia');
const base = dummy('x').skills;

// Vessia without some of her skills, to read the others alone
const without = (...prefixes: string[]) => {
  const card = structuredClone(rosterCard('vessia'));
  card.skills.others = card.skills.others.filter(
    (skill) => !prefixes.some((prefix) => skill.name.startsWith(prefix)),
  );
  return card;
};
// Vessia who never charges her special
const patient = (from = rosterCard('vessia')) => {
  const card = structuredClone(from);
  card.skills.special.energy = 9999;
  return card;
};
const foeWith = (...others: object[]) =>
  dummy('foe', { skills: { ...base, others } });
const immune = foeWith({
  kind: 'STATUS_IMMUNITY',
  name: 'Antidote',
  statuses: ['poison'],
});

const purification = {
  kind: 'SUPPORT',
  name: 'Purification',
  event: 'turn-start',
  targetingStrategy: 'self',
  purge: true,
};
const purifier = foeWith(purification);
// Purges itself from its sixth turn on, the one following the first special
const latePurifier = foeWith(
  ...[6, 7, 8].map((interval) => ({ ...purification, interval })),
);

const elusive = {
  ...foeWith({
    kind: 'TRANSFORMATION',
    name: 'Insaisissable',
    activationEvent: 'turn-start',
    eventOnly: true,
    activationTurn: 6,
    activationCondition: {
      type: 'health-threshold',
      operator: 'above',
      threshold: 0,
    },
    duration: 5,
    statAlterations: [
      {
        type: 'agility',
        rate: 7.8,
        duration: 5,
        targetingStrategy: 'self',
        polarity: 'buff',
      },
    ],
  }),
  agility: 10,
};

const poisoner = dummy('poisoner', {
  attack: 100,
  skills: {
    ...base,
    simpleAttack: {
      ...base.simpleAttack,
      effects: [{ type: 'POISON', rate: 1, level: 3 }],
    },
  },
});

const indexOf = (steps: any[], kind: string, name?: string) =>
  steps.findIndex((s) => s.kind === kind && (!name || s.name === name));
const from = (steps: any[], kind: string, name?: string) =>
  steps.slice(indexOf(steps, kind, name));
const before = (steps: any[], kind: string, name?: string) =>
  steps.slice(0, indexOf(steps, kind, name));
// Her own actions: the swamp hits carry her name too
const actions = (steps: any[]) =>
  actionsOf(steps, 'vessia').filter((name) => name !== SWAMP);
const poisonedIds = (steps: any[]) =>
  ofKind(steps, 'status_change')
    .filter((s) => s.status === 'poison')
    .map((s) => s.card.id);

describe('Vessia full kit', () => {
  const fight = useFight();
  const against = (foe: object = dummy('foe'), hero = vessia) =>
    fight([hero], [foe]);

  describe(FANGS, () => {
    // 70 attack: 42 physical + 49 water + 49 earth
    it('[VSS-ATK-1] strikes for 60% physical, 70% water and 70% earth', async () => {
      const steps = await against();

      expect(named(steps, 'attack', FANGS)[0].damages[0]).toMatchObject({
        damage: 140,
        kind: ['PHYSICAL', 'WATER', 'EARTH'],
      });
    });

    it('[VSS-ATK-2] poisons for 8% of her attack during one turn', async () => {
      rolling(0.79);
      const steps = await against();

      expect(ofKind(steps, 'state_effect')[0]).toMatchObject({
        type: 'poison',
        damage: 5.6,
        remainingTurns: 0,
      });
    });

    it('[VSS-ATK-2] does not poison past 80%', async () => {
      rolling(0.8);
      const steps = await against();

      expect(poisonedIds(before(steps, 'attack', BITE))).toEqual([]);
    });

    // 5% of 75
    it('[VSS-ATK-3] gives her 5% accuracy for her next turn at each hit', async () => {
      const steps = await against();

      expect(alterationsOf(steps, 'buff', FANGS)).toEqual([
        alteration('accuracy', 3.75, 1, 'vessia'),
      ]);
    });

    it('[VSS-ATK-3] piles up three times', async () => {
      const steps = before(await against(), 'attack', BITE);

      expect([
        named(steps, 'attack', FANGS).length,
        named(steps, 'buff', FANGS).length,
      ]).toEqual([4, 3]);
    });
  });

  describe(EMBRACE, () => {
    const embrace = async (hero = vessia, foe: object = dummy('foe')) =>
      from(await against(foe, hero), 'special_attack', EMBRACE);
    // No poison but the one of the special
    const pure = without(BITE, PATIENCE, MIST);

    it('[VSS-SPE-1] costs 50 energy', async () => {
      const steps = await against();

      expect(actions(before(steps, 'special_attack'))).toEqual([
        ...Array(4).fill(FANGS),
        BITE,
      ]);
    });

    it('[VSS-SPE-2] strikes for 100% of her attack in water', async () => {
      const [special] = await embrace(vessia, immune);

      expect(special.damages[0]).toMatchObject({
        damage: 70,
        kind: ['WATER'],
      });
    });

    it('[VSS-SPE-3] poisons for five turns', async () => {
      rolling(0.9);

      expect(statusTicks(await embrace(pure), 'poison', 'foe')).toEqual([
        4, 3, 2, 1, 0,
      ]);
    });

    it('[VSS-SPE-3] poisons for 25% of her attack', async () => {
      rolling(0.9);

      expect(ofKind(await embrace(pure), 'state_effect')[0].damage).toBe(17.5);
    });

    // The foe purges itself at each turn start
    it('[VSS-SPE-4] withstands a purge for two turns, 65% of the time', async () => {
      rolling(0.64);
      const steps = before(await embrace(pure, purifier), 'effect_cleansed');

      expect(ofKind(steps, 'state_effect')).toHaveLength(2);
    });

    it('[VSS-SPE-4] gives way to a purge otherwise', async () => {
      rolling(0.65);
      const steps = before(await embrace(pure, purifier), 'effect_cleansed');

      expect(ofKind(steps, 'state_effect')).toEqual([]);
    });

    // Her ultimate has just brought the poison of the bite to level 3
    it.each([
      [0.64, 2],
      [0.65, 0],
    ])(
      '[VSS-SPE-4] rolls the lock on a poison it prolongs (%p)',
      async (roll, ticks) => {
        rolling(roll);
        const steps = before(
          await embrace(vessia, latePurifier),
          'effect_cleansed',
        );

        expect(ofKind(steps, 'state_effect')).toHaveLength(ticks);
      },
    );

    // 25% of 50
    it('[VSS-SPE-5] slows the target by 25% for three turns', async () => {
      rolling(0.69);
      const [slow] = ofKind(await embrace(pure), 'debuff');

      expect(slow.alterations).toEqual([alteration('speed', 12.5, 3, 'foe')]);
    });

    it('[VSS-SPE-5] does not slow past 70%', async () => {
      rolling(0.7);

      expect(ofKind(await embrace(pure), 'debuff')).toEqual([]);
    });

    it('[VSS-SPE-6] marks the target until the end of the fight', async () => {
      const [mark] = named(await embrace(), 'weak_point_revealed', SNAKE_MARK);

      expect([mark.card, mark.remainingTurns]).toEqual([
        card('foe'),
        undefined,
      ]);
    });

    // The foe rises to 88 agility after the mark: 75 accuracy and a full
    // streak reach 86.25, the mark alone 90
    it('[VSS-SPE-6] gives her 20% accuracy against the marked target', async () => {
      const steps = await embrace(vessia, elusive);
      const [next] = named(steps, 'attack', FANGS);

      expect(next.damages[0].dodge).toBe(false);
    });

    it('[VSS-SPE-7] strikes for 40% more a target already poisoned', async () => {
      const [special] = await embrace();

      expect(special.damages[0].damage).toBe(98);
    });

    it('[VSS-SPE-8] poisons a target already poisoned for one more turn', async () => {
      rolling(0.9);
      const steps = await embrace(without(PATIENCE, MIST));

      expect(ofKind(steps, 'state_effect')[0].remainingTurns).toBe(5);
    });
  });

  describe('Sang Froid', () => {
    const striker = (type: string, effects: object[] = []) =>
      dummy('foe', {
        accuracy: 75,
        attack: 100,
        skills: {
          ...base,
          simpleAttack: {
            ...base.simpleAttack,
            damages: [{ type, rate: 1 }],
            effects,
          },
        },
      });
    const firstHit = async (type: string, hero = vessia) =>
      hitsOn(await against(striker(type), hero), 'vessia')[0].dodge;

    it(`[VSS-SAN-1] refuses every poison (${COLD_BLOOD})`, async () => {
      const venom = { type: 'POISON', rate: 0.1, level: 3 };
      const steps = await against(striker('FIRE', [venom]));

      expect(poisonedIds(steps)).not.toContain('vessia');
    });

    // 70 agility, 80.5 against a physical attack of 75 accuracy
    it('[VSS-SAN-2] dodges physical attacks 15% better', async () => {
      expect(await firstHit('PHYSICAL')).toBe(true);
    });

    it(`[VSS-SAN-2] owes that dodge to ${COLD_BLOOD_DODGE}`, async () => {
      expect(await firstHit('PHYSICAL', without(COLD_BLOOD_DODGE))).toBe(false);
    });

    it('[VSS-SAN-2] gains nothing against an elemental attack', async () => {
      expect(await firstHit('FIRE')).toBe(false);
    });
  });

  describe(MIST, () => {
    // Vessia stands second: a, b and c face her
    const lineUp = async () =>
      fight(
        [dummy('left'), vessia, dummy('right')],
        ['a', 'b', 'c', 'd'].map((id) => dummy(id)),
      );

    it('[VSS-BRU-1] forms right after her poison', async () => {
      rolling(0);
      const steps = await against();

      expect(steps[indexOf(steps, 'status_change') + 1]).toMatchObject({
        kind: 'stance_started',
        name: MIST,
      });
    });

    it(`[VSS-BRU-2] poisons the three enemies in front, one time out of two (${FUMES})`, async () => {
      rolling(0.49);
      const poisoned = poisonedIds(before(await lineUp(), 'special_attack'));

      expect([...new Set(poisoned)].sort()).toEqual(['a', 'b', 'c']);
    });

    it('[VSS-BRU-2] poisons nobody past 50%', async () => {
      rolling(0.5);
      const poisoned = poisonedIds(before(await lineUp(), 'special_attack'));

      expect([...new Set(poisoned)]).toEqual(['b']);
    });

    // Only the bite of her fifth turn poisons here
    it('[VSS-BRU-3] lasts two turns after her last poison', async () => {
      rolling(0.9);
      const steps = await against(dummy('foe'), patient());
      const mist = before(from(steps, 'stance_started', MIST), 'stance_ended');

      expect(named(mist, 'attack', FANGS)).toHaveLength(2);
    });
  });

  describe(BITE, () => {
    const firstBite = async (foe: object) =>
      named(await against(foe), 'attack', BITE)[0].damages[0];

    it('[VSS-MOR-1] strikes for 150% physical', async () => {
      expect(await firstBite(dummy('foe'))).toMatchObject({
        damage: 105,
        kind: ['PHYSICAL'],
      });
    });

    // 75 accuracy, 97.5 for the bite
    it('[VSS-MOR-2] lands on a foe her fangs miss', async () => {
      const steps = await against(dummy('foe', { agility: 95 }));

      expect(
        hitsOn(steps, 'foe')
          .slice(0, 5)
          .map((hit) => hit.dodge),
      ).toEqual([true, true, true, true, false]);
    });

    // 105 - 50 / 2
    it('[VSS-MOR-3] ignores half of the defense', async () => {
      const { damage } = await firstBite(dummy('foe', { defense: 50 }));

      expect(damage).toBe(80);
    });

    // 15% of 70
    it('[VSS-MOR-4] always poisons, for 15% of her attack and three turns', async () => {
      rolling(0.99);
      const [tick] = ofKind(await against(), 'state_effect');

      expect(tick).toMatchObject({ damage: 10.5, remainingTurns: 2 });
    });

    it('[VSS-MOR-5] brings 20 energy when the target is already poisoned', async () => {
      const steps = await against(dummy('foe'), without(PATIENCE));

      expect(named(steps, 'energy_gained', BITE)[0].amount).toBe(20);
    });

    it('[VSS-MOR-5] brings nothing when it is not', async () => {
      const steps = await against(immune);

      expect(ofKind(steps, 'energy_gained')).toEqual([]);
    });

    it('[VSS-MOR-6] replaces her attack every five turns', async () => {
      const steps = await against(dummy('foe'), patient(without(PATIENCE)));

      expect(positionsOf(actions(steps), BITE).slice(0, 3)).toEqual([4, 9, 14]);
    });
  });

  describe(PATIENCE, () => {
    it('[VSS-PAZ-1] sets off at her sixth turn', async () => {
      const steps = await against();

      expect(actions(before(steps, 'transformation_started'))).toHaveLength(5);
    });

    it('[VSS-PAZ-1] sets off once', async () => {
      const steps = await against();

      expect(named(steps, 'transformation_started', PATIENCE)).toHaveLength(1);
    });

    // 12% of 70, in earth
    it('[VSS-PAZ-2] hurts the enemies four times for 12% of her attack', async () => {
      const swamp = named(await against(), 'attack', SWAMP);

      expect(hitsOn(swamp, 'foe').map((hit) => hit.damage)).toEqual(
        Array(4).fill(8.4),
      );
    });

    // 20% of 50
    it('[VSS-PAZ-3] slows the enemies by 20%', async () => {
      const steps = await against();

      expect(alterationsOf(steps, 'debuff', SWAMP)).toEqual([
        alteration('speed', 10, 4, 'foe'),
      ]);
    });

    // The bite of her fifth turn left a level 2 poison
    it('[VSS-PAZ-4] brings the running poison to level 3 for five turns', async () => {
      rolling(0.9);
      const steps = await against(dummy('foe'), patient());
      const [tick] = ofKind(
        from(steps, 'transformation_started'),
        'state_effect',
      );

      expect(tick).toMatchObject({ damage: 17.5, remainingTurns: 4 });
    });

    // 8% of 500
    it('[VSS-PAZ-5] heals her for 8% of her health at each of its four turns', async () => {
      const steps = await against(dummy('foe', { attack: 140 }));
      const heals = named(steps, 'healing', SNAKE_HEAL);

      expect(heals.map((s) => s.heal[0].healed)).toEqual(Array(4).fill(40));
    });

    // 10% of 70
    it('[VSS-PAZ-6] gives her 10% speed at each of its four turns', async () => {
      const rises = named(await against(), 'buff', SPEED_RISE);

      expect(rises.map((s) => s.alterations[0].value)).toEqual([7, 7, 7, 7]);
    });

    it('[VSS-PAZ-6] takes that speed back when it ends', async () => {
      const [removed] = ofKind(await against(), 'buff_removed');

      expect(removed.removed).toHaveLength(4);
    });

    // The ally poisons b far more than Vessia poisons a
    it('[VSS-PAZ-7] ends on a free bite on the most poisoned enemy', async () => {
      const steps = await fight([vessia, poisoner], [dummy('a'), dummy('b')]);

      expect(named(steps, 'attack', FINAL_BITE)[0].damages).toEqual([
        expect.objectContaining({ defender: card('b'), damage: 105 }),
      ]);
    });

    it('[VSS-PAZ-7] bites right after the end of the ultimate', async () => {
      const steps = await against();

      expect(steps[indexOf(steps, 'transformation_ended') + 1].name).toBe(
        FINAL_BITE,
      );
    });
  });
});
