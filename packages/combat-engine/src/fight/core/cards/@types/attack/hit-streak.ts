import type { BuffType } from '@card-game/shared-types';
import { FightingCard } from '../../fighting-card';
import { AttackResult } from '../action-result/attack-result';
import { BuffResult } from '../action-result/alteration-result';

export type HitStreakSpec = {
  type: BuffType;
  rate: number;
  duration: number;
  maxStacks: number;
};

/**
 * A buff every landed hit of an attack adds to its attacker, up to a cap.
 * Each landed hit, at the cap included, restarts the whole pile, so a streak
 * lasts as long as the hits follow one another.
 */
export class HitStreak {
  constructor(
    private readonly name: string,
    private readonly spec: HitStreakSpec,
  ) {}

  public apply(attacker: FightingCard, results: AttackResult[]): BuffResult[] {
    const { type, rate, duration, maxStacks } = this.spec;

    return results
      .filter((result) => !result.dodge)
      .map(() =>
        attacker.stackBuff(type, rate, duration, { id: this.name, maxStacks }),
      )
      .filter((buff) => buff !== undefined)
      .map((alteration) => ({ target: attacker.identityInfo, alteration }));
  }
}
