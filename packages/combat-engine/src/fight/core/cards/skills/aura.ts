import type { StateEffectType } from '@card-game/shared-types';
import { FightingCard } from '../fighting-card';
import { HealOverTimeTick } from '../@types/heal-over-time/heals-over-time';
import { statusCategoryOf } from '../@types/state/status-category';

export type StatusDamageReduction = {
  rate: number;
  statuses: StateEffectType[];
};

/**
 * Card-bound passive over the two deck neighbours of its owner, while it
 * lives: heals them at the start of their turn and softens the ticks of the
 * damage-over-time statuses it names.
 */
export class AuraSkill {
  constructor(
    public readonly name: string,
    private readonly healRate: number,
    private readonly reduction?: StatusDamageReduction,
  ) {
    if (!(healRate > 0) && !reduction) {
      throw new Error(
        'An aura needs a heal rate above 0 or a status damage reduction',
      );
    }
    if (reduction && !(reduction.rate > 0 && reduction.rate <= 1)) {
      throw new Error(
        `An aura status damage reduction needs a rate in ]0, 1], got ${reduction.rate}`,
      );
    }
    const lasting = reduction?.statuses.filter(
      (type) => statusCategoryOf(type) !== 'damage-over-time',
    );
    if (lasting?.length) {
      throw new Error(
        `An aura only reduces damage-over-time statuses, not: ${lasting.join(', ')}`,
      );
    }
  }

  /** The heal `owner` gives `bearer` at the start of its turn, if any. */
  public heal(
    owner: FightingCard,
    bearer: FightingCard,
  ): HealOverTimeTick | undefined {
    if (
      !(this.healRate > 0) ||
      bearer.isDead() ||
      bearer.refusesSupportFrom(owner)
    ) {
      return undefined;
    }
    const healed = bearer.healShareOfMaxHealth(this.healRate);

    return healed > 0 ? { name: this.name, source: owner, healed } : undefined;
  }

  public statusDamageRate(type: StateEffectType): number {
    return this.reduction?.statuses.includes(type)
      ? 1 - this.reduction.rate
      : 1;
  }
}
