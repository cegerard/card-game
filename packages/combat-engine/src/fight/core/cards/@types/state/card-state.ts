import type { StateEffectType } from '@card-game/shared-types';
import { FightingCard } from '../../fighting-card';
import { StateResult } from '../action-result/state-result';
import { EffectLevel } from '../attack/effect-level';

export interface CardState {
  type: StateEffectType;
  level?: EffectLevel;
  remainingTurns: number;
  terminationEvent?: string;
  /** Set, no cleanse nor purge removes the status for now. */
  readonly resistsCleanse?: boolean;

  /** `damageRate` scales the damage of a ticking status (default 1). */
  applyState(card: FightingCard, damageRate?: number): StateResult;
}
