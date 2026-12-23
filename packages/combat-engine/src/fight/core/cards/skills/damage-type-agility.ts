import { DamageType } from '@card-game/shared-types';

/**
 * Card-bound passive: its owner dodges with more agility, a share of its base
 * stat, the attacks dealing nothing but one damage type.
 */
export class DamageTypeAgilitySkill {
  constructor(
    public readonly name: string,
    private readonly damageType: DamageType,
    private readonly rate: number,
  ) {
    if (!(rate > 0)) {
      throw new Error(
        `A damage type agility needs a rate above 0, got ${rate}`,
      );
    }
  }

  public rateAgainst(damageTypes: DamageType[]): number {
    const pure =
      damageTypes.length > 0 &&
      damageTypes.every((type) => type === this.damageType);

    return pure ? this.rate : 0;
  }
}
