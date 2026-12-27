import { Trigger } from './trigger';

export const TRANSFORMATION_ENDED = 'transformation-ended';

/** Fires on a card at the turn end its transformation runs out. */
export class TransformationEndedTrigger implements Trigger {
  public readonly id = TRANSFORMATION_ENDED;

  isTriggered(triggerName: string): boolean {
    return triggerName === TRANSFORMATION_ENDED;
  }
}
