import { FightingCard } from '../../fighting-card';

/** `below` and `above` are strict; `at-least` holds at the threshold too. */
export type HealthOperator = 'below' | 'above' | 'at-least';

export function meetsHealthThreshold(
  healthRatio: number,
  operator: HealthOperator,
  threshold: number,
): boolean {
  if (operator === 'below') return healthRatio < threshold;
  if (operator === 'at-least') return healthRatio >= threshold;
  return healthRatio > threshold;
}

export class HealthThresholdCondition {
  constructor(
    readonly operator: HealthOperator,
    readonly threshold: number,
  ) {}

  evaluate(card: FightingCard): boolean {
    return meetsHealthThreshold(
      card.healthRatio,
      this.operator,
      this.threshold,
    );
  }
}
