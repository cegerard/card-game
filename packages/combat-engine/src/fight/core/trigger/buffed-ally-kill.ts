import { Trigger } from './trigger';

export const BUFFED_ALLY_KILL = 'buffed-ally-kill';

/** Fires on the caster of a buff whose bearer, one of its allies, killed an enemy. */
export class BuffedAllyKillTrigger implements Trigger {
  public readonly id = BUFFED_ALLY_KILL;

  isTriggered(triggerId: string): boolean {
    return triggerId === BUFFED_ALLY_KILL;
  }
}
