import { FightingContext } from '../@types/fighting-context';
import { SpecialResult } from '../@types/action-result/special-result';
import { FightingCard } from '../fighting-card';
import { TargetingCardStrategy } from '../../targeting-card-strategies/targeting-card-strategy';

const ENERGY_INCREASE_FACTOR = 10;

/**
 * Interface representing a special skill in the card game.
 */
export interface Special {
  name: string;

  /**
   * Determines if the special skill is ready to be used based on the current energy level.
   *
   * @param actualEnergy - The current energy level.
   * @param surcharge - Extra energy the special costs right now (an enemy battlefield), 0 by default.
   * @param discount - Share of its cost the card does not pay right now (an ally boon), 0 by default.
   * @returns A boolean indicating whether the special skill is ready.
   */
  ready(actualEnergy: number, surcharge?: number, discount?: number): boolean;

  /**
   * Launches the special skill.
   *
   * @param source - The card that is using the special skill.
   * @param context - The context of the fight.
   * @param targetingStrategy - The override strategy to use instead of the skill's default strategy, if applicable
   * @returns The result of the special skill attack.
   */
  launch(
    source: FightingCard,
    context: FightingContext,
    targetingStrategy?: TargetingCardStrategy,
  ): SpecialResult;

  /**
   * Whether the special would act on somebody: a special finding nobody is not
   * cast, the card keeps its energy and takes its regular action instead.
   */
  findsTargets(source: FightingCard, context: FightingContext): boolean;

  /**
   * Increases the current energy level, never past what the special needs.
   *
   * @param actualEnergy - The current energy level.
   * @param surcharge - Extra energy the special costs right now (an enemy battlefield), 0 by default.
   * @param amount - The energy gained, a turn's worth by default.
   * @param discount - Share of its cost the card does not pay right now, 0 by default.
   * @returns The new energy level after the increase.
   */
  increaseEnergy(
    actualEnergy: number,
    amount?: number,
    surcharge?: number,
    discount?: number,
  ): number;

  /**
   * Get the kind of special skill.
   *
   * @returns The kind of special skill.
   */
  getSpecialKind(): string;
}

/**
 * Energy bookkeeping shared by every special: it is ready once the gauge
 * reaches `energyNeeded`, and gains a fixed amount each turn up to it.
 */
export abstract class BaseSpecial implements Special {
  constructor(
    readonly name: string,
    protected readonly energyNeeded: number,
  ) {}

  public ready(actualEnergy: number, surcharge = 0, discount = 0): boolean {
    return actualEnergy >= this.cost(surcharge, discount);
  }

  public increaseEnergy(
    actualEnergy: number,
    amount: number = ENERGY_INCREASE_FACTOR,
    surcharge = 0,
    discount = 0,
  ): number {
    return Math.min(actualEnergy + amount, this.cost(surcharge, discount));
  }

  private cost(surcharge: number, discount: number): number {
    return Math.round(this.energyNeeded * (1 - discount)) + surcharge;
  }

  public findsTargets(_source: FightingCard, _context: FightingContext) {
    return true;
  }

  public abstract launch(
    source: FightingCard,
    context: FightingContext,
    targetingStrategy?: TargetingCardStrategy,
  ): SpecialResult;

  public abstract getSpecialKind(): string;
}
