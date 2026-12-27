import { round2 } from '../../../../tools/round';
import { FightingCard } from '../../fighting-card';
import { StateResult } from '../action-result/state-result';
import { EffectLevel } from '../attack/effect-level';
import { Poison } from './poison';

export function poisonTurns(level: EffectLevel): number {
  return 2 * level - 1;
}

export class CardStatePoisoned implements Poison {
  public readonly type = 'poison';
  public level: EffectLevel;
  public remainingTurns: number;
  public damageValue: number;
  public readonly terminationEvent?: string;

  constructor(
    level: EffectLevel,
    remainingTurns: number,
    damageValue: number,
    terminationEvent?: string,
    private lockedTurns = 0,
  ) {
    this.level = level;
    this.remainingTurns = remainingTurns;
    this.damageValue = damageValue;
    this.terminationEvent = terminationEvent;
  }

  public get resistsCleanse(): boolean {
    return this.lockedTurns > 0;
  }

  public get pendingDamage(): number {
    return this.damageValue * this.remainingTurns;
  }

  public prolong(turns: number, lockedTurns: number): void {
    this.remainingTurns += turns;
    this.lockedTurns = Math.max(this.lockedTurns, lockedTurns);
  }

  public peak(damage: number): void {
    this.level = 3;
    this.remainingTurns = poisonTurns(3);
    this.damageValue = Math.max(this.damageValue, damage);
  }

  public applyState(card: FightingCard, damageRate = 1): StateResult {
    if (card.isFrozen) return;

    this.remainingTurns--;
    this.lockedTurns--;
    const damage = card.addRealDamage(round2(this.damageValue * damageRate));

    return {
      type: 'poison',
      card,
      damage,
      remainingHealth: card.actualHealth,
      remainingTurns: this.remainingTurns,
    };
  }
}
