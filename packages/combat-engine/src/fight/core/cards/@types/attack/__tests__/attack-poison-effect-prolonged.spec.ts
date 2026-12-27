import { PoisonAttackEffect, PoisonOptions } from '../attack-poison-effect';
import { StackedPoisonAttackEffect } from '../attack-stacked-poison-effect';
import { EffectLevel } from '../effect-level';
import { EffectTriggeredDebuff } from '../effect-triggered-debuff';
import { RandomizerFake } from '../../../../../../../test/helpers/randomizer-fake';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../../fighting-card';
import { StatusImmunitySkill } from '../../../skills/status-immunity';

const randomizer = new RandomizerFake();
const poison = (level: EffectLevel, options?: PoisonOptions) =>
  new PoisonAttackEffect(
    0.1,
    level,
    randomizer,
    new EffectTriggeredDebuff(1, 'speed', 0.25, 3, randomizer),
    undefined,
    undefined,
    options,
  );
const embrace = poison(3, { poisonedExtraTurns: 1 });

describe('PoisonAttackEffect on a target already poisoned', () => {
  let attacker: FightingCard;
  let target: FightingCard;

  const lay = (effect: { applyEffect: PoisonAttackEffect['applyEffect'] }) =>
    effect.applyEffect(target, attacker, null);
  // A tick counts its own turn out
  const turnsLeft = () => target.applyStateEffects()[0].remainingTurns + 1;

  beforeEach(() => {
    randomizer.reset();
    attacker = createFightingCard({ attack: 100 });
    target = createFightingCard({ health: 10000 });
  });

  it('lasts the turns of its level on a healthy target', () => {
    lay(embrace);

    expect(turnsLeft()).toBe(5);
  });

  it('lasts longer over a poison of a lower level', () => {
    lay(poison(1));
    lay(embrace);

    expect(turnsLeft()).toBe(6);
  });

  it('prolongs a running poison of its own level', () => {
    lay(poison(3));
    lay(embrace);

    expect(turnsLeft()).toBe(6);
  });

  it('lasts longer over a stacked poison', () => {
    lay(new StackedPoisonAttackEffect(0.03, 3, 3, 2, randomizer));
    lay(embrace);

    expect(turnsLeft()).toBe(6);
  });

  it('rolls its triggered debuff when it prolongs the poison', () => {
    lay(poison(3));

    expect(lay(embrace).triggeredDebuff).toBeDefined();
  });

  it('is ignored at the same level without extra turns', () => {
    lay(poison(3));

    expect(lay(poison(3))).toBeUndefined();
  });

  it('does not prolong the poison of a dead target', () => {
    lay(poison(3));
    target.addRealDamage(10000);

    expect(lay(embrace)).toBeUndefined();
  });

  it('does not prolong the poison of a target that resists', () => {
    target = createFightingCard({
      health: 10000,
      resistance: 100,
      randomizer,
    });
    randomizer.setNextRandomValue(0.9);
    lay(poison(3));
    randomizer.setNextRandomValue(0);

    expect(lay(embrace)).toBeUndefined();
  });
});

describe('PoisonAttackEffect cleanse lock', () => {
  let target: FightingCard;

  const lay = (probability?: number) =>
    poison(3, { cleanseLock: { turns: 2, probability } }).applyEffect(
      target,
      createFightingCard({ attack: 100 }),
      null,
    );

  beforeEach(() => {
    randomizer.reset();
    target = createFightingCard({ health: 10000 });
  });

  it('holds against a cleanse', () => {
    lay();

    expect(target.cleanseRandomStatus()).toBeUndefined();
  });

  it('holds against a purge', () => {
    lay();
    target.applyStateEffects();

    expect(target.purge().cleansed).toEqual([]);
  });

  it('is gone after its turns', () => {
    lay();
    target.applyStateEffects();
    target.applyStateEffects();

    expect(target.cleanseRandomStatus()).toBe('poison');
  });

  it('is not laid when its roll fails', () => {
    randomizer.setNextRandomValue(0.7);
    lay(0.65);

    expect(target.cleanseRandomStatus()).toBe('poison');
  });
});

describe('StatusImmunitySkill', () => {
  const immune = () =>
    createFightingCard({
      statusImmunity: new StatusImmunitySkill('Sang Froid', ['poison']),
    });

  beforeEach(() => randomizer.reset());

  it('refuses the status it names', () => {
    const target = immune();
    poison(1).applyEffect(target, createFightingCard(), null);

    expect(target.isPoisoned).toBe(false);
  });

  it('lets another status of the same category through', () => {
    expect(immune().refusesStatus('burn')).toBe(false);
  });

  it('throws on an unknown status', () => {
    expect(() => new StatusImmunitySkill('x', ['mud' as 'poison'])).toThrow(
      'unknown statuses: mud',
    );
  });
});
