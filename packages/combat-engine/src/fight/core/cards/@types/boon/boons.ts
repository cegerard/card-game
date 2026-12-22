import { DamageType } from '@card-game/shared-types';
import { countDown } from '../count-down';

/** Extra damage of one type every hit of the bearer deals, `name` stacking its casts. */
type HitDamage = {
  name: string;
  damageType: DamageType;
  amount: number;
  remainingTurns: number;
};

/** Share of its special cost the bearer does not pay. */
type EnergyDiscount = { rate: number; remainingTurns: number };

/**
 * What allies grant a card for a few turns besides alterations; each runs on
 * the bearer clock like a buff.
 */
export class Boons {
  private hitDamage: HitDamage[] = [];
  private discount: EnergyDiscount | null = null;

  /** A new cast of the same name adds its amount and restarts the duration. */
  public addHitDamage(
    name: string,
    damageType: DamageType,
    amount: number,
    duration: number,
  ): void {
    const running = this.hitDamage.find((bonus) => bonus.name === name);
    this.hitDamage = [
      ...this.hitDamage.filter((bonus) => bonus !== running),
      {
        name,
        damageType,
        amount: amount + (running?.amount ?? 0),
        remainingTurns: duration,
      },
    ];
  }

  /** A new discount replaces the running one. */
  public grantEnergyDiscount(rate: number, duration: number): void {
    if (!(rate > 0 && rate < 1)) {
      throw new Error(`Energy discount must be in ]0, 1[, got ${rate}`);
    }
    this.discount = { rate, remainingTurns: duration };
  }

  public get hitDamages(): { damageType: DamageType; amount: number }[] {
    return this.hitDamage.map(({ damageType, amount }) => ({
      damageType,
      amount,
    }));
  }

  public get energyDiscount(): number {
    return this.discount?.rate ?? 0;
  }

  public tick(): void {
    this.hitDamage = this.hitDamage
      .map((bonus) => countDown(bonus).left)
      .filter((bonus) => bonus !== null);
    this.discount = countDown(this.discount).left;
  }
}
