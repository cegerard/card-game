import { BadRequestException } from '@nestjs/common';
import { TargetingStrategy } from '@card-game/shared-types';
import { TargetedAll } from '../core/targeting-card-strategies/targeted-all';
import { TargetedFromPosition } from '../core/targeting-card-strategies/targeted-from-position';
import { TargetedLineThree } from '../core/targeting-card-strategies/targeted-line-three';
import { AllOwnerCards } from '../core/targeting-card-strategies/all-owner-cards';
import { AllAllies } from '../core/targeting-card-strategies/all-allies';
import { Launcher } from '../core/targeting-card-strategies/launcher';
import { AlliedCardByIdStrategy } from '../core/targeting-card-strategies/allied-card-by-id';
import {
  LastAttackerOfAllyTargetingStrategy,
  LastDodgedAttackerStrategy,
} from '../core/targeting-card-strategies/last-attacker-of-ally';
import {
  LowestHealthAllyStrategy,
  MostWoundedAllyStrategy,
} from '../core/targeting-card-strategies/most-wounded-ally';
import { ProtectedAllyStrategy } from '../core/targeting-card-strategies/protected-ally';
import {
  FastestAllyStrategy,
  LowestHealthPointsAllyStrategy,
  StrongestAllyStrategy,
} from '../core/targeting-card-strategies/ranked-ally';
import { RandomEnemiesStrategy } from '../core/targeting-card-strategies/random-enemies';
import { LowestHealthEnemyStrategy } from '../core/targeting-card-strategies/lowest-health-enemy';
import { MostPoisonedEnemyStrategy } from '../core/targeting-card-strategies/most-poisoned-enemy';
import { Randomizer } from '../core/randomizer';
import { TargetingCardStrategy } from '../core/targeting-card-strategies/targeting-card-strategy';

const STATIC_STRATEGY_MAP: Record<string, TargetingCardStrategy> = {
  [TargetingStrategy.ALL_ALLIES]: new AllAllies(),
  [TargetingStrategy.ALL_OWNER_CARD]: new AllOwnerCards(),
  [TargetingStrategy.LINE_THREE]: new TargetedLineThree(),
  [TargetingStrategy.POSITION_BASED]: new TargetedFromPosition(),
  [TargetingStrategy.PROTECTED_ALLY]: new ProtectedAllyStrategy(),
  [TargetingStrategy.FASTEST_ALLY]: new FastestAllyStrategy(),
  [TargetingStrategy.SELF]: new Launcher(),
  [TargetingStrategy.TARGET_ALL]: new TargetedAll(),
  [TargetingStrategy.LOWEST_HEALTH_ALLY]: new LowestHealthAllyStrategy(),
  [TargetingStrategy.LOWEST_HEALTH_POINTS_ALLY]:
    new LowestHealthPointsAllyStrategy(),
  [TargetingStrategy.STRONGEST_ALLY]: new StrongestAllyStrategy(),
  [TargetingStrategy.LOWEST_HEALTH_ENEMY]: new LowestHealthEnemyStrategy(),
  [TargetingStrategy.MOST_POISONED_ENEMY]: new MostPoisonedEnemyStrategy(),
};

export function buildTargetingStrategy(
  strategyName: string,
  targetCardId?: string,
  threshold?: number,
  targetCount?: number,
  randomizer?: Randomizer,
): TargetingCardStrategy {
  if (strategyName === TargetingStrategy.SPECIAL_TARGETS) {
    throw new BadRequestException(
      'special-targets only names the targets of a HEALING special, for its shield',
    );
  }
  if (strategyName === TargetingStrategy.RANDOM_ENEMIES) {
    // Only SpecialDto carries targetCount: anywhere else the request is malformed.
    if (targetCount === undefined)
      throw new BadRequestException(
        `${strategyName} targeting is for specials only, with a targetCount`,
      );
    if (!randomizer)
      throw new Error(`${strategyName} targeting needs the fight randomizer`);
    return new RandomEnemiesStrategy(targetCount, randomizer);
  }
  if (strategyName === TargetingStrategy.MOST_WOUNDED_ALLY) {
    if (threshold === undefined)
      throw new Error(
        `${strategyName} strategy requires activationCondition.threshold`,
      );
    return new MostWoundedAllyStrategy(threshold);
  }
  if (strategyName === TargetingStrategy.LINKED_ALLY) {
    if (!targetCardId)
      throw new Error(`${strategyName} strategy requires targetCardId`);
    return new AlliedCardByIdStrategy(targetCardId);
  }
  if (
    strategyName === TargetingStrategy.LAST_ATTACKER_OF_ALLY ||
    strategyName === TargetingStrategy.LAST_DODGED_ATTACKER
  ) {
    if (!targetCardId)
      throw new Error(`${strategyName} strategy requires targetCardId`);
    return strategyName === TargetingStrategy.LAST_DODGED_ATTACKER
      ? new LastDodgedAttackerStrategy(targetCardId)
      : new LastAttackerOfAllyTargetingStrategy(targetCardId);
  }
  const strategy = STATIC_STRATEGY_MAP[strategyName];
  if (!strategy) throw new Error(`Unknown targeting strategy: ${strategyName}`);
  return strategy;
}
