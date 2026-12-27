import { Trigger } from './trigger';

export const POISON_APPLIED = 'poison-applied';

/**
 * Fires on the attacker after each of its attacks that laid or prolonged a
 * poison, whatever the number of targets. An affliction or a reactive attack
 * does not count, so a poison laid by a skill it feeds never feeds it back.
 */
export class PoisonAppliedTrigger implements Trigger {
  public readonly id = POISON_APPLIED;

  isTriggered(triggerName: string): boolean {
    return triggerName === POISON_APPLIED;
  }
}
