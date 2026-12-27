import { FightingCard } from '../../fighting-card';
import { DamageTypeBonus } from './damage-type-bonus';

/**
 * Boosts an attack when the defender is already poisoned, by levels or by
 * stacks, read before the hit applies its own effects.
 */
export class PoisonedTargetBonus extends DamageTypeBonus {
  protected isEarned(_attacker: FightingCard, defender: FightingCard): boolean {
    return defender.isPoisoned;
  }
}
