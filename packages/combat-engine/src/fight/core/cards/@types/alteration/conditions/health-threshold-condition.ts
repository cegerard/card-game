import { FightingCard } from '../../../fighting-card';
import { FightingContext } from '../../fighting-context';
import { AlterationCondition } from '../alteration-condition';
import {
  HealthOperator,
  meetsHealthThreshold,
} from '../../skill-activation-conditions/health-threshold-condition';

export class HealthThresholdCondition implements AlterationCondition {
  public readonly id = 'health-threshold';

  constructor(
    private readonly threshold: number,
    private readonly operator: HealthOperator = 'above',
  ) {}

  public evaluate(source: FightingCard, _context: FightingContext): boolean {
    return meetsHealthThreshold(
      source.healthRatio,
      this.operator,
      this.threshold,
    );
  }
}
