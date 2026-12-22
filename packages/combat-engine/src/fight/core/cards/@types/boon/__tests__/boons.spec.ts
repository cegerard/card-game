import { DamageType } from '@card-game/shared-types';
import { Boons } from '../boons';

describe('Boons', () => {
  let boons: Boons;

  beforeEach(() => {
    boons = new Boons();
  });

  it('adds up the hit damage of every cast of the same name', () => {
    boons.addHitDamage('Flammes', DamageType.FIRE, 51, 2);
    boons.addHitDamage('Flammes', DamageType.FIRE, 51, 2);

    expect(boons.hitDamages).toEqual([
      { damageType: DamageType.FIRE, amount: 102 },
    ]);
  });

  it('restarts the duration of the hit damage on a new cast', () => {
    boons.addHitDamage('Flammes', DamageType.FIRE, 51, 2);
    boons.tick();
    boons.tick();
    boons.addHitDamage('Flammes', DamageType.FIRE, 51, 2);
    boons.tick();

    expect(boons.hitDamages).toHaveLength(1);
  });

  it('lets the hit damage run out like a buff', () => {
    boons.addHitDamage('Flammes', DamageType.FIRE, 51, 2);
    [1, 2, 3].forEach(() => boons.tick());

    expect(boons.hitDamages).toEqual([]);
  });

  it('grants a special cost discount', () => {
    boons.grantEnergyDiscount(0.2, 2);

    expect(boons.energyDiscount).toBe(0.2);
  });

  it('lets the discount run out like a buff', () => {
    boons.grantEnergyDiscount(0.2, 2);
    [1, 2, 3].forEach(() => boons.tick());

    expect(boons.energyDiscount).toBe(0);
  });

  it('rejects a discount outside ]0, 1[', () => {
    expect(() => boons.grantEnergyDiscount(1, 2)).toThrow(
      'Energy discount must be in ]0, 1[',
    );
  });
});
