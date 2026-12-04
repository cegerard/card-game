import { StepKind } from '@card-game/shared-types';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../fighting-card';
import { Player } from '../../../player';
import { SupportSkill, SupportConfig } from '../support';
import { NextAction } from '../../../trigger/next-action';
import { EveryNTurnsCondition } from '../../@types/attack/conditions/every-n-turns-condition';
import { LowestHealthAllyStrategy } from '../../../targeting-card-strategies/most-wounded-ally';
import { CardStatePoisoned } from '../../@types/state/card-state-poisoned';
import { CardStateBurned } from '../../@types/state/card-state-burned';
import { skillResultsToSteps } from '../../../fight-simulator/skill-results-to-steps';

const GUST: SupportConfig = {
  shield: { rate: 0.4, duration: 2 },
  cleanse: 1,
  alterations: [{ type: 'speed', rate: 0.2, duration: 1, polarity: 'buff' }],
};

describe('SupportSkill', () => {
  let caster: FightingCard;
  let ally: FightingCard;
  let skill: SupportSkill;

  const launch = () =>
    skill.launch(caster, {
      sourcePlayer: new Player('p1', [caster, ally]),
      opponentPlayer: new Player('p2', [createFightingCard()]),
    });
  const cooldown = (turns: number) =>
    Array.from({ length: turns }).forEach(() => skill.tick());

  beforeEach(() => {
    caster = createFightingCard({ health: 520 });
    ally = createFightingCard({ health: 2000, speed: 100, resistance: 0 });
    skill = new SupportSkill(
      'Bourrasque',
      new NextAction(),
      new LowestHealthAllyStrategy(),
      new EveryNTurnsCondition(3),
      GUST,
    );
  });

  it('sizes the shield on the caster max health', () => {
    expect(launch().results[0].shield.points).toBe(208);
  });

  it('sizes the shield on the target max health with that basis', () => {
    const shield = {
      rate: 0.4,
      duration: 2,
      basis: 'target-max-health' as const,
    };
    skill = new SupportSkill(
      'Bourrasque',
      new NextAction(),
      new LowestHealthAllyStrategy(),
      new EveryNTurnsCondition(3),
      { shield },
    );

    expect(launch().results[0].shield.points).toBe(800);
  });

  it('rejects an unknown shield basis', () => {
    const shield = { rate: 0.4, duration: 2, basis: 'source-attack' as any };

    expect(
      () =>
        new SupportSkill(
          'x',
          new NextAction(),
          new LowestHealthAllyStrategy(),
          new EveryNTurnsCondition(3),
          { shield },
        ),
    ).toThrow('Unknown SUPPORT shield basis: source-attack');
  });

  it('cleanses a status of the target', () => {
    ally.setState(new CardStatePoisoned(1, 3, 10));

    expect(launch().results[0].cleansed).toEqual(['poison']);
  });

  const purging = () =>
    new SupportSkill(
      'Purification',
      new NextAction(),
      new LowestHealthAllyStrategy(),
      new EveryNTurnsCondition(3),
      { purge: true },
    );

  it('purges every status of the target', () => {
    ally.setState(new CardStatePoisoned(1, 3, 10));
    ally.setState(new CardStateBurned(1, 3, 10));
    skill = purging();

    expect(launch().results[0].cleansed).toEqual(['poison', 'burn']);
  });

  it('purges every debuff of the target', () => {
    ally.applyDebuff('speed', 0.2, 2);
    ally.applyDebuff('attack', 0.1, 2);
    skill = purging();
    launch();

    expect(ally.actualSpeed).toBe(100);
  });

  it('reports the debuffs it purged', () => {
    ally.applyDebuff('speed', 0.2, 2);
    skill = purging();

    expect(launch().results[0].purgedDebuffs).toEqual([
      { type: 'speed', value: 20 },
    ]);
  });

  it('rejects a cleanse along a purge', () => {
    expect(
      () =>
        new SupportSkill(
          'x',
          new NextAction(),
          new LowestHealthAllyStrategy(),
          new EveryNTurnsCondition(3),
          { cleanse: 1, purge: true },
        ),
    ).toThrow('SUPPORT takes a cleanse or a purge, not both');
  });

  it('alters the target', () => {
    launch();

    expect(ally.actualSpeed).toBe(120);
  });

  it('waits for its cooldown', () => {
    cooldown(2);

    expect(skill.isTriggered('next-action')).toBe(false);
  });

  it('fires once its cooldown ran out', () => {
    cooldown(3);

    expect(skill.isTriggered('next-action')).toBe(true);
  });

  it('restarts its cooldown once it helped somebody', () => {
    cooldown(3);
    launch();

    expect(skill.isTriggered('next-action')).toBe(false);
  });

  it('keeps its cooldown when nobody needed it', () => {
    cooldown(3);
    ally.addRealDamage(ally.maxHealth);
    launch();

    expect(skill.isTriggered('next-action')).toBe(true);
  });

  it('reports the shield, the cleanse, then the buff', () => {
    ally.setState(new CardStatePoisoned(1, 3, 10));

    expect(skillResultsToSteps(caster, [launch()]).map((s) => s.kind)).toEqual([
      StepKind.ShieldApplied,
      StepKind.EffectCleansed,
      StepKind.Buff,
    ]);
  });

  it('rejects a support that does nothing', () => {
    expect(
      () =>
        new SupportSkill(
          'Vide',
          new NextAction(),
          new LowestHealthAllyStrategy(),
          new EveryNTurnsCondition(3),
          {},
        ),
    ).toThrow(
      'SUPPORT skill requires a shield, a cleanse, a purge or alterations',
    );
  });

  describe('with an energy cost', () => {
    beforeEach(() => {
      skill = new SupportSkill(
        'Métamorphose Partagée',
        new NextAction(),
        new LowestHealthAllyStrategy(),
        new EveryNTurnsCondition(3),
        { ...GUST, energyCost: 5 },
      );
      caster.gainEnergy(10);
    });

    it('spends its cost once it helped somebody', () => {
      launch();

      expect(caster.actualEnergy).toBe(5);
    });

    it('helps nobody below its cost', () => {
      caster.spendEnergy(6);

      expect(launch().results).toEqual([]);
    });

    it('keeps its cooldown below its cost', () => {
      caster.spendEnergy(6);
      cooldown(3);
      launch();

      expect(skill.isTriggered('next-action')).toBe(true);
    });

    it('costs nothing when nobody needed it', () => {
      ally.addRealDamage(ally.maxHealth);
      launch();

      expect(caster.actualEnergy).toBe(10);
    });
  });

  describe('on a target turning its buffs away', () => {
    beforeEach(() => {
      skill = new SupportSkill(
        'Métamorphose Partagée',
        new NextAction(),
        new LowestHealthAllyStrategy(),
        new EveryNTurnsCondition(3),
        { alterations: GUST.alterations, energyCost: 5 },
      );
      caster.gainEnergy(10);
      ally.blockSupport(2);
    });

    it('helps nobody', () => {
      expect(launch().results).toEqual([]);
    });

    it('spends no energy', () => {
      launch();

      expect(caster.actualEnergy).toBe(10);
    });

    it('keeps its cooldown', () => {
      cooldown(3);
      launch();

      expect(skill.isTriggered('next-action')).toBe(true);
    });
  });
});

describe('SupportSkill buffs', () => {
  it('remember their caster', () => {
    const caster = createFightingCard({});
    const ally = createFightingCard({ attack: 100 });
    new SupportSkill(
      'Métamorphose',
      new NextAction(),
      new LowestHealthAllyStrategy(),
      new EveryNTurnsCondition(3),
      {
        alterations: [
          { type: 'attack', rate: 0.3, duration: 3, polarity: 'buff' },
        ],
      },
    ).launch(caster, {
      sourcePlayer: new Player('p1', [caster, ally]),
      opponentPlayer: new Player('p2', [createFightingCard()]),
    });

    expect(ally.buffCasters()).toEqual([caster]);
  });
});
