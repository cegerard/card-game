import {
  actionsOf,
  alteration,
  alterationsOf,
  card,
  dummy,
  named,
  ofKind,
  rosterCard,
  useFight,
} from '../helpers/kit';

const CLAWS = 'Griffes Solaires';
const SOLAR_MARK = 'Marque Solaire';
const EYE = 'Œil Stratégique';
const ELAN = 'Griffes Solaires - Élan';
const ROAR = 'Rugissement de Ralliement';
const PACK_SPEED = 'Esprit de Meute - Vitesse';
const PACK_DEFENSE = 'Esprit de Meute - Défense';
const CALL = 'Esprit de Meute - Appel';
const FURY = 'Esprit de Meute - Fureur';
const ASSAULT = 'Assaut Coordonné';
const BURST = 'Assaut Coordonné - Explosion';
const LEGACY = 'Héritage de la Lionne Solaire';
const LAST_SHIELD = 'Héritage de la Lionne Solaire - Bouclier';
const VENGEANCE = 'Héritage de la Lionne Solaire - Rage de Vengeance';
const AURA = 'Aura de Flammes Partagées';

const sekhara = rosterCard('sekhara');

// Sekhara whose claws reveal only the weak points named, to read each alone
const clawsRevealing = (...names: string[]) => {
  const card = structuredClone(rosterCard('sekhara'));
  card.skills.simpleAttack = {
    ...card.skills.simpleAttack,
    effects: card.skills.simpleAttack.effects.filter((effect) =>
      names.includes(effect.weakPoint.name),
    ),
  };
  return card;
};

// Sekhara without her ultimate, to read what falls short of 40% alone
const withoutLegacy = () => {
  const card = structuredClone(rosterCard('sekhara'));
  card.skills.others = card.skills.others.filter(
    (skill) => !skill.name.startsWith(LEGACY),
  );
  return card;
};

const ally = (overrides = {}) => dummy('ally', { attack: 100, ...overrides });

// Its special costs 60 energy, 10 an action
const caster = () => {
  const card = ally();
  card.skills.special = {
    ...card.skills.special,
    name: 'Blast',
    energy: 60,
  };
  return card;
};

const hitsBy = (steps: any[], id: string) =>
  ofKind(steps, 'attack')
    .filter((s) => s.attacker.id === id)
    .map((s) => s.damages[0]);
const before = (steps: any[], kind: string) =>
  steps.slice(
    0,
    steps.findIndex((s) => s.kind === kind),
  );

describe('Sekhara full kit', () => {
  const fight = useFight();

  const alone = () => fight([sekhara], [dummy('foe')]);
  const withAlly = (leader = sekhara, partner = ally()) =>
    fight([leader, partner], [dummy('foe')]);
  // The foe hits the ally in front of it, Sekhara standing next to it
  const neighbourHit = (attack: number, leader = sekhara) =>
    fight(
      [dummy('ally', { health: 1000 }), leader],
      [dummy('foe', { attack })],
    );
  // The foe hits Sekhara: under 40% at the first hit, dead at the second
  const fall = (partner = ally()) =>
    fight([sekhara, partner], [dummy('foe', { attack: 400 })]);

  describe(CLAWS, () => {
    // 85 attack: 68 physical + 59 fire (0.7 x 85 falls under 59.5)
    it('[SEK-ATK-1] strikes for 80% physical and 70% fire', async () => {
      const steps = await alone();

      expect(named(steps, 'attack', CLAWS)[0].damages[0]).toMatchObject({
        damage: 127,
        kind: ['PHYSICAL', 'FIRE'],
      });
    });

    it('[SEK-ATK-2] lays a Marque Solaire on the target for two turns', async () => {
      const steps = await alone();

      expect(named(steps, 'weak_point_revealed', SOLAR_MARK)[0]).toMatchObject({
        card: card('foe'),
        remainingTurns: 2,
      });
    });

    // 100 attack x 1.15
    it('[SEK-ATK-3] makes an ally deal 15% more to the marked target', async () => {
      const steps = await withAlly(clawsRevealing(SOLAR_MARK));

      expect(hitsBy(steps, 'ally')[0].damage).toBe(115);
    });

    it('[SEK-ATK-4] brings 15 energy instead of 10', async () => {
      const steps = await alone();

      expect(named(steps, 'energy_gained', ELAN)[0]).toMatchObject({
        amount: 5,
        energy: 15,
      });
    });
  });

  describe(ROAR, () => {
    // 15 energy an attack: the special comes on her fifth action
    it('[SEK-SPE-1] costs 60 energy', async () => {
      const steps = await alone();

      expect(actionsOf(before(steps, 'special_stance'), 'sekhara')).toEqual([
        CLAWS,
        CLAWS,
        CLAWS,
        CLAWS,
      ]);
    });

    it('[SEK-SPE-1] gives her allies 25% attack for two turns, not herself', async () => {
      const steps = await withAlly();

      expect(alterationsOf(steps, 'buff', ROAR)[0]).toEqual(
        alteration('attack', 25, 2, 'ally'),
      );
    });

    // 125 attack, plus 51 fire (60% of 85); her claws mark nothing here
    it('[SEK-SPE-2] makes each hit of her allies deal 60% of her attack more in fire', async () => {
      const steps = await withAlly(clawsRevealing());
      const roar = steps.findIndex((s) => s.kind === 'special_stance');

      expect(hitsBy(steps.slice(roar), 'ally')[0].damage).toBe(176);
    });

    // The special at 48 instead of 60: cast on its sixth action, not its seventh
    it('[SEK-SPE-3] lowers the special cost of her allies by 20%', async () => {
      const steps = await withAlly(sekhara, caster());

      expect(actionsOf(steps, 'ally').indexOf('Blast')).toBe(5);
    });

    it('[SEK-SPE-4] gives her allies 15% speed for two turns', async () => {
      const steps = await withAlly();

      expect(alterationsOf(steps, 'buff', ROAR)[1]).toEqual(
        alteration('speed', 7.5, 2, 'ally'),
      );
    });
  });

  describe(EYE, () => {
    it('[SEK-OEI-1] reveals a weak point on the target for two turns', async () => {
      const steps = await alone();

      expect(named(steps, 'weak_point_revealed', EYE)[0]).toMatchObject({
        card: card('foe'),
        remainingTurns: 2,
      });
    });

    // 100 attack x 1.2
    it('[SEK-OEI-2] makes an ally deal 20% more to that weak point', async () => {
      const steps = await withAlly(clawsRevealing(EYE));

      expect(hitsBy(steps, 'ally')[0].damage).toBe(120);
    });

    // 127, then 127 x 1.2 at every hit: the weak point never piles up
    it('[SEK-OEI-3] keeps one weak point on each enemy', async () => {
      const steps = await fight([clawsRevealing(EYE)], [dummy('foe')]);

      expect(
        hitsBy(steps, 'sekhara')
          .slice(0, 3)
          .map((hit) => hit.damage),
      ).toEqual([127, 152, 152]);
    });
  });

  describe('Esprit de Meute', () => {
    const pack = () =>
      fight(
        [sekhara, ...['a', 'b', 'c', 'd'].map((id) => dummy(id))],
        [dummy('foe')],
      );

    // 4 allies x 8% of 75
    it('[SEK-MEU-1] gives her 8% speed for each living ally', async () => {
      const steps = await pack();

      expect(alterationsOf(steps, 'buff', PACK_SPEED)[0]).toEqual(
        alteration('speed', 24, null, 'sekhara'),
      );
    });

    // 4 allies x 5% of 55
    it('[SEK-MEU-1] gives her 5% defense for each living ally', async () => {
      const steps = await pack();

      expect(alterationsOf(steps, 'buff', PACK_DEFENSE)[0]).toEqual(
        alteration('defense', 11, null, 'sekhara'),
      );
    });

    // The ally next to her falls to 250 of 1000
    it('[SEK-MEU-2] grants her 30 energy when a neighbour falls under 30%', async () => {
      const steps = await neighbourHit(750);

      expect(named(steps, 'energy_gained', CALL)[0]).toMatchObject({
        amount: 30,
        energy: 45,
      });
    });

    // 85 x 1.5: 102 physical + 89 fire, x 1.38 for her two weak points
    it('[SEK-MEU-3] makes her next attack deal 50% more', async () => {
      const steps = await neighbourHit(750, withoutLegacy());

      expect(hitsBy(steps, 'sekhara')[1].damage).toBe(264);
    });

    it('[SEK-MEU-3] reports her next attack empowered', async () => {
      const steps = await neighbourHit(750);

      expect(named(steps, 'attack_empowered', FURY)[0].cards).toEqual([
        card('sekhara'),
      ]);
    });
  });

  describe(ASSAULT, () => {
    const assault = () =>
      fight(
        [sekhara, dummy('ally-1', { attack: 50 }), dummy('ally-2')],
        [dummy('sturdy', { health: 9000 }), dummy('frail', { health: 3000 })],
      );

    it('[SEK-ASS-1] marks the enemy with the fewest health points for two turns', async () => {
      const steps = await assault();

      expect(ofKind(steps, 'vulnerability_applied')[0]).toMatchObject({
        card: card('frail'),
        damageType: 'FIRE',
        rate: 0.3,
        remainingTurns: 2,
      });
    });

    // 68 physical + 59.5 x 1.3 fire, x 1.38 for her two weak points
    it('[SEK-ASS-1] makes the marked enemy take 30% more fire damage', async () => {
      const steps = await withAlly();
      const marked = before(steps, 'vulnerability_ended');

      expect(named(marked, 'attack', CLAWS).at(-1).damages[0].damage).toBe(200);
    });

    // 1.5 x 85 x 1.3 = 166, x 1.38 for her two weak points
    it('[SEK-ASS-2] explodes for 150% of her attack in fire at the third hit', async () => {
      const steps = await withAlly();

      expect(named(steps, 'attack', BURST)[0]).toMatchObject({
        attacker: card('sekhara'),
        damages: [
          expect.objectContaining({ defender: card('foe'), damage: 229 }),
        ],
      });
    });

    // Her hit, the ally hit, her hit
    it('[SEK-ASS-2] explodes right after the third hit', async () => {
      const steps = await withAlly();
      const burst = steps.indexOf(named(steps, 'attack', BURST)[0]);

      expect(steps[burst - 1]).toMatchObject({ name: CLAWS });
    });

    it('[SEK-ASS-3] comes back every three turns', async () => {
      const steps = await withAlly();

      expect(
        actionsOf(before(steps, 'vulnerability_applied'), 'sekhara'),
      ).toHaveLength(2);
    });

    it('[SEK-ASS-4] needs a living ally', async () => {
      const steps = await alone();

      expect(ofKind(steps, 'vulnerability_applied')).toEqual([]);
    });
  });

  describe(LEGACY, () => {
    // The ally falls to 350 of 1000
    it('[SEK-ULT-1] sets off when an ally falls under 40%', async () => {
      const steps = await neighbourHit(650);

      expect(named(steps, 'transformation_started', LEGACY)[0]).toMatchObject({
        card: card('sekhara'),
        remainingTurns: 2,
      });
    });

    // She falls to 198 of 540
    it('[SEK-ULT-1] sets off when she falls under 40%', async () => {
      const steps = await fall();
      const start = steps.indexOf(
        named(steps, 'transformation_started', LEGACY)[0],
      );

      expect(steps[start - 1].damages[0].defender).toEqual(card('sekhara'));
    });

    it('[SEK-ULT-2] gives her 40% attack, 30% defense and 50% speed for two turns', async () => {
      const steps = await fall();

      expect(alterationsOf(steps, 'buff', LEGACY)).toEqual([
        alteration('attack', 34, 2, 'sekhara'),
        alteration('defense', 16.5, 2, 'sekhara'),
        alteration('speed', 37.5, 2, 'sekhara'),
      ]);
    });

    it('[SEK-ULT-3] gives her allies 30% of her bonuses, not herself', async () => {
      const steps = await fall(ally({ defense: 100 }));

      expect(alterationsOf(steps, 'buff', AURA)).toEqual([
        alteration('attack', 12, 2, 'ally'),
        alteration('defense', 9, 2, 'ally'),
        alteration('speed', 7.5, 2, 'ally'),
      ]);
    });

    it('[SEK-ULT-4] makes the attacks of her allies lay the Marque Solaire', async () => {
      const steps = await fall();

      expect(
        named(steps, 'weak_point_revealed', SOLAR_MARK).find(
          (s) => s.source.id === 'ally',
        ),
      ).toMatchObject({ card: card('foe') });
    });

    // 112 attack x 2 x 1.4 on a critical hit
    it('[SEK-ULT-5] raises the critical damage of her allies by 40%', async () => {
      const steps = await fight(
        [clawsRevealing(), ally({ criticalChance: 1 })],
        [dummy('foe', { attack: 400 })],
      );

      expect(hitsBy(steps, 'ally')[0].damage).toBe(314);
    });

    it('[SEK-ULT-6] keeps the aura two more turns when she falls during it', async () => {
      const steps = await fall();

      expect(named(steps, 'battlefield_extended', AURA)[0].extraTurns).toBe(2);
    });

    // 30% of her 540 health
    it('[SEK-ULT-7] shields her allies for 30% of her max health when she falls', async () => {
      const steps = await fall();

      expect(named(steps, 'shield_applied', LAST_SHIELD)[0].targets).toEqual([
        { target: card('ally'), points: 162 },
      ]);
    });

    it('[SEK-ULT-8] gives her allies Rage de Vengeance when she falls', async () => {
      const steps = await fall();

      expect(alterationsOf(steps, 'buff', VENGEANCE)).toEqual([
        alteration('attack', 50, 2, 'ally'),
      ]);
    });
  });
});
