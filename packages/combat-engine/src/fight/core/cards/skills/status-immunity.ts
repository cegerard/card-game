import type { StateEffectType } from '@card-game/shared-types';
import { statusCategoryOf } from '../@types/state/status-category';

/**
 * Card-bound passive: its owner refuses the statuses it names for the whole
 * fight, where a stance immunity covers a whole category.
 */
export class StatusImmunitySkill {
  constructor(
    public readonly name: string,
    private readonly statuses: StateEffectType[],
  ) {
    const unknown = statuses.filter((type) => !statusCategoryOf(type));
    if (unknown.length > 0) {
      throw new Error(
        `A status immunity names unknown statuses: ${unknown.join(', ')}`,
      );
    }
  }

  public covers(type: StateEffectType): boolean {
    return this.statuses.includes(type);
  }
}
