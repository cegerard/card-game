import { FightingCard } from '../fighting-card';
import { FightingContext } from '../@types/fighting-context';
import { AttackEffect, EffectResult } from '../@types/attack/attack-effect';
import { AttackCondition } from '../@types/attack/attack-condition';
import { AlwaysTrueAttackCondition } from '../@types/attack/conditions/always-true-attack-condition';
import { TargetingCardStrategy } from '../../targeting-card-strategies/targeting-card-strategy';
import { Trigger } from '../../trigger/trigger';
import { Skill, SkillKind, SkillResults } from './skill';

export type AfflictionOptions = {
  requiredStance?: string;
  /** Turns between two afflictions; it restarts once somebody was targeted. */
  cooldown?: AttackCondition;
  /** Silent while its owner stands without a living ally. */
  requiresAlly?: boolean;
};

/**
 * Lays its effect on every card targeted when its event fires, without an
 * attack: nothing to dodge, no damage dealt. The effect keeps its own rules
 * (probability, cap, immunity, resistance). On `enemy-turn-start`, only the enemy
 * starting its turn is reached, when the targeting covers it.
 */
export class AfflictionSkill implements Skill {
  public readonly id = 'affliction';
  public readonly requiredStance?: string;
  public readonly requiresAlly?: boolean;
  private readonly cooldown: AttackCondition;

  constructor(
    public readonly name: string,
    private readonly effect: AttackEffect,
    private readonly trigger: Trigger,
    private readonly targetingStrategy: TargetingCardStrategy,
    options: AfflictionOptions = {},
  ) {
    this.requiredStance = options.requiredStance;
    this.requiresAlly = options.requiresAlly;
    this.cooldown = options.cooldown ?? new AlwaysTrueAttackCondition();
  }

  launch(source: FightingCard, context: FightingContext): SkillResults {
    const { startingEnemy } = context;
    const targets = this.targetingStrategy
      .targetedCards(source, context.sourcePlayer, context.opponentPlayer)
      .filter((target) => !startingEnemy || target === startingEnemy);
    if (targets.length > 0) this.cooldown.reset();

    return {
      skillKind: SkillKind.Affliction,
      name: this.name,
      results: targets
        .map((target) => this.effect.applyEffect(target, source, context))
        .filter((result): result is EffectResult => result != null),
    };
  }

  isTriggered(triggerName: string): boolean {
    return this.trigger.isTriggered(triggerName) && this.cooldown.isTriggered();
  }

  tick(): void {
    this.cooldown.tick();
  }
}
