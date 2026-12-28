import { DamageType } from '@card-game/shared-types';
import { FightingCard } from '../../fighting-card';
import { DamageTypeBonus } from './damage-type-bonus';

/** Boosts an attack while the attacker holds strictly more than `threshold` of its health. */
export class HealthyAttackerBonus extends DamageTypeBonus {
  constructor(
    private readonly threshold: number,
    damageType: DamageType | undefined,
    multiplier: number,
  ) {
    super(damageType, multiplier);
    if (!(threshold > 0 && threshold < 1)) {
      throw new Error(
        `HealthyAttackerBonus threshold must be within ]0, 1[, got ${threshold}`,
      );
    }
  }

  protected isEarned(attacker: FightingCard): boolean {
    return attacker.healthRatio > this.threshold;
  }
}
