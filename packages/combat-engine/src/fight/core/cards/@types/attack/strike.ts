import type { DamageType } from '@card-game/shared-types';

/** What a dodge roll reads of the attack itself, whoever launches it. */
export type Strike = {
  damageTypes: DamageType[];
  /** Share of its base accuracy the attacker gains for this attack alone. */
  accuracyRate?: number;
};
