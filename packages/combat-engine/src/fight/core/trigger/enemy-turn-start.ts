import { Trigger } from './trigger';

export const ENEMY_TURN_START = 'enemy-turn-start';

/**
 * Fires when the turn of an enemy starts, even one that skips it, with that
 * enemy as `startingEnemy`.
 */
export class EnemyTurnStartTrigger implements Trigger {
  public readonly id = ENEMY_TURN_START;

  isTriggered(triggerName: string): boolean {
    return triggerName === ENEMY_TURN_START;
  }
}
