import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { RandomizerFake } from '../../../../../../../test/helpers/randomizer-fake';
import { FightingCard } from '../../../fighting-card';
import { Player } from '../../../../player';
import { Battlefield } from '../battlefield';
import { WeakPointAttackEffect } from '../../attack/attack-weak-point-effect';

const PACK = new Battlefield({
  name: 'Aura de Flammes Partagées',
  duration: 2,
  allies: {
    excludesCaster: true,
    alterations: [{ type: 'attack', rate: 0.12, polarity: 'buff' }],
    criticalDamageRate: 0.4,
    hitEffects: [
      new WeakPointAttackEffect(
        { name: 'Marque Solaire', duration: 2, damageMultiplier: 1.15 },
        new RandomizerFake(),
      ),
    ],
  },
});

describe('Battlefield aura for the allies alone', () => {
  let caster: FightingCard;
  let ally: FightingCard;
  let enemy: FightingCard;
  let context: { sourcePlayer: Player; opponentPlayer: Player };

  beforeEach(() => {
    caster = createFightingCard({ attack: 100 });
    ally = createFightingCard({ attack: 100, accuracy: 9999 });
    enemy = createFightingCard({ agility: 0 });
    context = {
      sourcePlayer: new Player('p1', [ally, caster]),
      opponentPlayer: new Player('p2', [enemy]),
    };
    PACK.deploy(caster, context);
  });

  it('leaves its caster out', () => {
    expect(caster.battlefieldDeployments).toEqual([]);
  });

  it('does not alter its caster', () => {
    expect(caster.actualAttack).toBe(100);
  });

  it('alters the allies of its caster', () => {
    expect(ally.actualAttack).toBe(112);
  });

  it('raises the critical damage of the allies', () => {
    expect(ally.criticalMultiplier(2)).toBe(2.8);
  });

  it('makes each landed hit of an ally lay its hit effects', () => {
    ally.launchAttack(context);

    expect(enemy.hasWeakPoint()).toBe(true);
  });
});
