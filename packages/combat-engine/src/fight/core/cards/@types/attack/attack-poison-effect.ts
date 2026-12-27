import { FightingCard } from '../../fighting-card';
import { AttackEffect, failsChance, StateEffectResult } from './attack-effect';
import { CardStatePoisoned, poisonTurns } from '../state/card-state-poisoned';
import { EffectLevel } from './effect-level';
import { FightingContext } from '../fighting-context';
import { EffectTriggeredDebuff } from './effect-triggered-debuff';
import { round2 } from '../../../../tools/round';
import { Randomizer } from '../../../randomizer';

export type PoisonOptions = {
  /**
   * Turns added on a target already poisoned: to the poison laid, or to the
   * running one when its level keeps the new one out.
   */
  poisonedExtraTurns?: number;
  /** Chance (always, by default) no cleanse removes it for `turns` turns. */
  cleanseLock?: { turns: number; probability?: number };
};

export class PoisonAttackEffect implements AttackEffect {
  public readonly rate: number;
  public readonly level: EffectLevel;
  public readonly type = 'poison' as const;
  public readonly triggeredDebuff?: EffectTriggeredDebuff;
  public readonly terminationEvent?: string;
  public readonly probability?: number;
  private readonly randomizer: Randomizer;

  constructor(
    rate: number,
    level: EffectLevel,
    randomizer: Randomizer,
    triggeredDebuff?: EffectTriggeredDebuff,
    terminationEvent?: string,
    probability?: number,
    private readonly options: PoisonOptions = {},
  ) {
    this.rate = rate;
    this.level = level;
    this.randomizer = randomizer;
    this.triggeredDebuff = triggeredDebuff;
    this.terminationEvent = terminationEvent;
    this.probability = probability;
  }

  public applyEffect(
    defender: FightingCard,
    card: FightingCard,
    context: FightingContext,
  ): StateEffectResult {
    if (failsChance(this.randomizer, this.probability)) return;
    if (defender.frozenLevel > 0) return;

    const extraTurns = defender.isPoisoned
      ? (this.options.poisonedExtraTurns ?? 0)
      : 0;
    if (defender.poisonLevel >= this.level) {
      return defender.prolongPoison(extraTurns, () => this.rollCleanseLock())
        ? this.reportOn(defender)
        : undefined;
    }

    const poisonedState = new CardStatePoisoned(
      this.level,
      poisonTurns(this.level) + extraTurns,
      round2(card.attackPower(context) * this.rate),
      this.terminationEvent,
      this.rollCleanseLock(),
    );
    if (!defender.setState(poisonedState)) return;

    return this.reportOn(defender);
  }

  /** Turns the poison laid or prolonged resists a cleanse, 0 when the roll fails. */
  private rollCleanseLock(): number {
    const lock = this.options.cleanseLock;
    if (!lock || failsChance(this.randomizer, lock.probability)) return 0;

    return lock.turns;
  }

  private reportOn(defender: FightingCard): StateEffectResult {
    const effectResult: StateEffectResult = {
      type: this.type,
      card: defender,
    };
    const appliedDebuff = this.triggeredDebuff?.tryApply(defender);
    if (appliedDebuff) {
      effectResult.triggeredDebuff = { card: defender, debuff: appliedDebuff };
    }
    return effectResult;
  }
}
