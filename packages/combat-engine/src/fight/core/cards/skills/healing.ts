import { RateBasis } from '@card-game/shared-types';
import { TargetingCardStrategy } from '../../targeting-card-strategies/targeting-card-strategy';
import { FightingCard } from '../fighting-card';
import { HealingSkillResults, Skill, SkillKind } from './skill';
import { Trigger } from '../../trigger/trigger';
import { ActivatableTrigger } from '../../trigger/activatable-trigger';
import { FightingContext } from '../@types/fighting-context';
import { applyHealing } from './heal-basis';

export class Healing implements Skill {
  public id = 'healing-skill';

  public readonly name: string;
  private readonly effectRate: number;
  private readonly trigger: Trigger;
  private readonly targetingStrategy: TargetingCardStrategy;
  private readonly powerId?: string;
  private readonly activationLimit?: number;
  private readonly endEvent?: string;
  private readonly healBasis?: RateBasis;
  private activationCount = 0;

  constructor(
    name: string,
    effectRate: number,
    trigger: Trigger,
    targetingStrategy: TargetingCardStrategy,
    powerId?: string,
    activationLimit?: number,
    endEvent?: string,
    healBasis?: RateBasis,
    public readonly requiredStance?: string,
  ) {
    this.name = name;
    this.effectRate = effectRate;
    this.trigger = trigger;
    this.targetingStrategy = targetingStrategy;
    this.powerId = powerId;
    this.activationLimit = activationLimit;
    this.endEvent = endEvent;
    this.healBasis = healBasis;
  }

  launch(
    source: FightingCard,
    context: FightingContext,
    _targetingOverride?: TargetingCardStrategy,
  ): HealingSkillResults {
    const targetedCards = this.targetingStrategy
      .targetedCards(source, context.sourcePlayer, context.opponentPlayer)
      .filter((target) => !target.refusesSupportFrom(source));

    this.activationCount++;
    const isExhausted =
      this.activationLimit !== undefined &&
      this.activationCount >= this.activationLimit;
    const endEvent = isExhausted ? this.endEvent : undefined;

    const healingResults = targetedCards.map((targetedCard) => ({
      target: targetedCard.identityInfo,
      healAmount: applyHealing(
        source,
        targetedCard,
        this.effectRate,
        this.healBasis,
      ),
      remainingHealth: targetedCard.actualHealth,
    }));

    return {
      skillKind: SkillKind.Healing,
      results: healingResults,
      name: this.name,
      endEvent,
      powerId: this.powerId,
    };
  }

  isTriggered(triggerName: string): boolean {
    if (this.isExhausted()) return false;
    return this.trigger.isTriggered(triggerName);
  }

  activate(triggerId: string, context: FightingContext): void {
    if ('activate' in this.trigger) {
      (this.trigger as ActivatableTrigger).activate(triggerId, context);
    }
  }

  lifecycleEndEvent(): string | undefined {
    if (this.isExhausted()) return undefined;
    return this.endEvent;
  }

  private isExhausted(): boolean {
    return (
      this.activationLimit !== undefined &&
      this.activationCount >= this.activationLimit
    );
  }
}
