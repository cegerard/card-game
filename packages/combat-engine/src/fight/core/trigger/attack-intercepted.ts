import { Trigger } from './trigger';

export const ATTACK_INTERCEPTED = 'attack-intercepted';

/**
 * Fires on a guardian, and on it alone, after each landed hit it took in place
 * of the ally it protects and survived.
 */
export class AttackInterceptedTrigger implements Trigger {
  public readonly id = ATTACK_INTERCEPTED;

  isTriggered(triggerName: string): boolean {
    return triggerName === ATTACK_INTERCEPTED;
  }
}
