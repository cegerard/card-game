import {
  alteration,
  alterationsOf,
  card,
  deathOf,
  dummy,
  named,
  ofKind,
  rosterCard,
  useFight,
} from '../helpers/kit';

const SPARK = 'Étincelle de Chrysalide';
const TARGET = 'Cible Prioritaire';
const COCOON = 'Cocon de Flammes Régénératrices';
const FLAME = 'Flamme de Vie';
const GRACE_AGILITY = 'Grâce du Papillon - Esquive';
const GRACE_RESISTANCE = 'Grâce du Papillon - Résistance';
const GRACE_FRAGILITY = 'Grâce du Papillon - Fragilité';
const METAMORPHOSIS = 'Métamorphose Partagée';
const HARVEST = 'Métamorphose Partagée - Récolte';
const ASCENSION = 'Ascension du Phénix';
const MASS_HEAL = 'Ascension du Phénix - Soin de masse';
const PURIFICATION = 'Ascension du Phénix - Purification';
const LAST_SHIELD = 'Ascension du Phénix - Bouclier';

const lysandra = rosterCard('lysandra');

// Hits the card in front of it for 100; its special (8th action) for 5000
const striker = () => {
  const foe = dummy('foe', { attack: 100 });
  foe.skills.special = {
    ...foe.skills.special,
    energy: 70,
    damages: [{ type: 'PHYSICAL', rate: 50 }],
  };
  return foe;
};

// Hits and poisons every card for 100; its special (3rd action) for 1000
const sweeper = () => {
  const foe = dummy('foe', { attack: 100 });
  foe.skills.simpleAttack = {
    ...foe.skills.simpleAttack,
    targetingStrategy: 'target-all',
    effects: [{ type: 'POISON', rate: 0.3, level: 2 }],
  };
  foe.skills.special = {
    ...foe.skills.special,
    energy: 20,
    targetingStrategy: 'target-all',
    damages: [{ type: 'PHYSICAL', rate: 10 }],
  };
  return foe;
};

// Poisons every card for 30 a turn
const poisoner = () => {
  const foe = dummy('foe', { attack: 10 });
  foe.skills.simpleAttack = {
    ...foe.skills.simpleAttack,
    targetingStrategy: 'target-all',
    effects: [{ type: 'POISON', rate: 3, level: 2 }],
  };
  return foe;
};

// Her actions: a plain attack, or her special
const isActionOfLysandra = (s: any) =>
  (s.kind === 'attack' && s.attacker.id === 'lysandra') ||
  (s.kind === 'healing' && s.name === COCOON);

const healsOf = (steps: any[], name: string, id: string) =>
  named(steps, 'healing', name).flatMap((s) =>
    s.heal.filter((h) => h.target.id === id),
  );
const firstTick = (steps: any[], id: string) =>
  steps.find(
    (s) => s.kind === 'state_effect' && s.type === 'poison' && s.card.id === id,
  ).damage;
const hitsBy = (steps: any[], id: string) =>
  ofKind(steps, 'attack')
    .filter((s) => s.attacker.id === id)
    .map((s) => s.damages[0]);

describe('Lysandra full kit', () => {
  const fight = useFight();

  // The ally stands in front of the striker; Lysandra stands next to it
  const shelter = () =>
    fight([dummy('ally', { health: 1000 }), lysandra], [striker()]);
  // The frail ally falls to the first sweep, which sets her ultimate off
  const ascension = () =>
    fight(
      [
        lysandra,
        dummy('ally', { health: 10000 }),
        dummy('frail', { health: 50 }),
      ],
      [sweeper()],
    );

  describe(SPARK, () => {
    // 55 attack: 38.5 physical + 33 fire
    it('[LYS-ATK-1] strikes for 70% physical and 60% fire', async () => {
      const steps = await fight([lysandra], [dummy('foe')]);

      expect(named(steps, 'attack', SPARK)[0].damages[0]).toMatchObject({
        damage: 72,
        kind: ['PHYSICAL', 'FIRE'],
      });
    });

    it('[LYS-ATK-2] marks the target hit as Cible Prioritaire for two turns', async () => {
      const steps = await fight([lysandra], [dummy('foe')]);

      expect(named(steps, 'weak_point_revealed', TARGET)[0]).toMatchObject({
        card: card('foe'),
        remainingTurns: 2,
      });
    });

    // 75 accuracy against 79 agility: only the 15% of the mark lands the hit
    it('[LYS-ATK-3] lends her allies 15% accuracy against the marked target', async () => {
      const steps = await fight(
        [lysandra, dummy('ally', { accuracy: 75, attack: 10 })],
        [dummy('foe', { agility: 79 })],
      );

      expect(hitsBy(steps, 'ally')[0].dodge).toBe(false);
    });
  });

  describe(COCOON, () => {
    it('[LYS-SPE-1] heals the ally with the fewest health points for 25% of its max health', async () => {
      expect(healsOf(await shelter(), COCOON, 'ally')[0].healed).toBe(250);
    });

    it('[LYS-SPE-2] heals 8% of its max health at the start of its next turns', async () => {
      expect(healsOf(await shelter(), COCOON, 'ally')[1].healed).toBe(80);
    });

    it('[LYS-SPE-3] shields the healed ally for 15% of its max health', async () => {
      const [shield] = named(await shelter(), 'shield_applied', COCOON);

      expect(shield.targets).toEqual([{ target: card('ally'), points: 150 }]);
    });

    // The striker special would deal 5000 to a 1000 health points ally
    it('[LYS-SPE-4] leaves the ally at 20% of its health from a fatal blow during the cocoon', async () => {
      const steps = await shelter();
      const special = ofKind(steps, 'special_attack')[0];

      expect(special.damages[0].remainingHealth).toBe(200);
    });
  });

  describe(FLAME, () => {
    it('[LYS-VIE-1] heals her neighbours for 5% of their max health at their turn start', async () => {
      expect(healsOf(await shelter(), FLAME, 'ally')[0].healed).toBe(50);
    });

    it('[LYS-VIE-2] halves the poison ticks of her neighbours', async () => {
      const steps = await fight(
        [lysandra, dummy('ally'), dummy('far')],
        [poisoner()],
      );

      expect([firstTick(steps, 'ally'), firstTick(steps, 'far')]).toEqual([
        15, 30,
      ]);
    });
  });

  describe('Grâce du Papillon', () => {
    it('[LYS-GRA-1] raises her agility by 25%', async () => {
      const steps = await fight([lysandra], [dummy('foe')]);

      expect(alterationsOf(steps, 'buff', GRACE_AGILITY)).toEqual([
        alteration('agility', 21.25, null, 'lysandra'),
      ]);
    });

    it('[LYS-GRA-2] raises her resistance by 20%', async () => {
      const steps = await fight([lysandra], [dummy('foe')]);

      expect(alterationsOf(steps, 'buff', GRACE_RESISTANCE)).toEqual([
        alteration('resistance', 13, null, 'lysandra'),
      ]);
    });

    // 100 physical raised by 15% to 115, less her 45 defense
    it(`[LYS-GRA-3] takes 15% more physical damage (${GRACE_FRAGILITY})`, async () => {
      const steps = await fight([lysandra], [dummy('foe', { attack: 100 })]);
      const hit = named(steps, 'attack', 'Attack')[0];

      expect(hit.damages[0].damage).toBe(70);
    });
  });

  describe(METAMORPHOSIS, () => {
    const team = () =>
      fight(
        [
          lysandra,
          dummy('weak', { attack: 10 }),
          dummy('strong', { attack: 100, accuracy: 100 }),
        ],
        [dummy('tank'), dummy('frail', { health: 10000 })],
      );

    it('[LYS-MET-1] gives her strongest ally +30% attack, +20% speed and +15% accuracy for 3 turns', async () => {
      expect(alterationsOf(await team(), 'buff', METAMORPHOSIS)).toEqual([
        alteration('attack', 30, 3, 'strong'),
        alteration('speed', 10, 3, 'strong'),
        alteration('accuracy', 15, 3, 'strong'),
      ]);
    });

    // 10 energy before, 10 more for the action it takes, 5 spent
    it('[LYS-MET-2] costs 5 energy', async () => {
      expect(named(await team(), 'buff', METAMORPHOSIS)[0].energy).toBe(15);
    });

    it('[LYS-MET-3] waits 4 of her actions before the next one', async () => {
      const steps = await team();
      const [first, second] = named(steps, 'buff', METAMORPHOSIS).map((s) =>
        steps.indexOf(s),
      );
      const between = steps.slice(first + 1, second).filter(isActionOfLysandra);

      expect(between).toHaveLength(4);
    });

    it('[LYS-MET-4] gives her 3 energy when the buffed ally kills an enemy', async () => {
      const steps = await fight(
        [lysandra, dummy('strong', { attack: 100 })],
        [dummy('tank'), dummy('frail', { health: 700 })],
      );

      expect(named(steps, 'energy_gained', HARVEST)[0]).toMatchObject({
        card: card('lysandra'),
        amount: 3,
      });
    });
  });

  describe(ASCENSION, () => {
    it('[LYS-ULT-1] sets off at an ally death while she keeps 40% of her health', async () => {
      const [started] = named(
        await ascension(),
        'transformation_started',
        ASCENSION,
      );

      expect(started.card).toEqual(card('lysandra'));
    });

    // The sweep leaves her at 30 of her 100 health points: 30%
    it('[LYS-ULT-1] stays silent while she holds less than 40% of her health', async () => {
      const weak = rosterCard('lysandra', { health: 100 });
      const steps = await fight(
        [weak, dummy('frail', { health: 50 })],
        [sweeper()],
      );

      expect(named(steps, 'transformation_started', ASCENSION)).toEqual([]);
    });

    it('[LYS-ULT-2] heals the living allies for 35% of their max health', async () => {
      expect(healsOf(await ascension(), MASS_HEAL, 'frail')[0].healed).toBe(
        17.5,
      );
    });

    it('[LYS-ULT-3] brings the fallen ally back with 20% of its max health', async () => {
      const [revived] = named(await ascension(), 'revived', ASCENSION);

      expect(revived).toMatchObject({
        card: card('frail'),
        remainingHealth: 10,
      });
    });

    it('[LYS-ULT-4] purges the statuses of her allies', async () => {
      const steps = await ascension();

      expect(named(steps, 'effect_cleansed', PURIFICATION)[0]).toMatchObject({
        card: card('ally'),
        effectType: 'poison',
      });
    });

    it('[LYS-ULT-5] raises the defense by 25% and the resistance by 30% for 3 turns', async () => {
      const buffs = alterationsOf(await ascension(), 'buff', ASCENSION);

      expect(buffs.filter((a) => a.target.id === 'lysandra')).toEqual([
        alteration('defense', 11.25, 3),
        alteration('resistance', 19.5, 3),
      ]);
    });

    it('[LYS-ULT-6] makes what she laid last 3 more turns when she falls under it', async () => {
      const steps = await ascension();

      expect(steps[deathOf(steps, 'lysandra') + 2]).toMatchObject({
        kind: 'battlefield_extended',
        extraTurns: 3,
      });
    });

    it('[LYS-ULT-7] shields her allies for 20% of their max health when she falls under it', async () => {
      const steps = await ascension();

      expect(steps[deathOf(steps, 'lysandra') + 1]).toMatchObject({
        name: LAST_SHIELD,
        targets: [{ target: card('ally'), points: 2000 }],
      });
    });
  });
});
