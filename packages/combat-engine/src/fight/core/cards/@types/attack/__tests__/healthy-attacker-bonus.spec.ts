import { DamageType } from '@card-game/shared-types';
import { HealthyAttackerBonus } from '../healthy-attacker-bonus';
import { DamageComposition } from '../../damage/damage-composition';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';

const chargeDamages = [
  new DamageComposition(DamageType.PHYSICAL, 1),
  new DamageComposition(DamageType.EARTH, 0.75),
];

describe('HealthyAttackerBonus', () => {
  const bonus = new HealthyAttackerBonus(0.7, DamageType.PHYSICAL, 1.5);
  const defender = createFightingCard({});

  const ratesAfterLosing = (damage: number) => {
    const attacker = createFightingCard({ health: 100 });
    attacker.addRealDamage(damage);

    return bonus.applyTo(chargeDamages, attacker, defender).map((d) => d.rate);
  };

  it('boosts only its damage type above the threshold', () => {
    expect(ratesAfterLosing(29)).toEqual([1.5, 0.75]);
  });

  it('leaves the damages unchanged right at the threshold', () => {
    expect(ratesAfterLosing(30)).toEqual([1, 0.75]);
  });

  it('leaves the damages unchanged below the threshold', () => {
    expect(ratesAfterLosing(31)).toEqual([1, 0.75]);
  });

  it('reads the health of the attacker, not of the defender', () => {
    const wounded = createFightingCard({ health: 100 });
    wounded.addRealDamage(90);
    const healthy = createFightingCard({ health: 100 });

    const [physical] = bonus.applyTo(chargeDamages, healthy, wounded);

    expect(physical.rate).toBe(1.5);
  });

  it.each([0, 1, NaN])('rejects a threshold of %s', (threshold) => {
    expect(
      () => new HealthyAttackerBonus(threshold, DamageType.PHYSICAL, 1.5),
    ).toThrow(
      `HealthyAttackerBonus threshold must be within ]0, 1[, got ${threshold}`,
    );
  });
});
