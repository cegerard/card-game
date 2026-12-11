import { FightingCard } from '../fighting-card';
import { FightingContext } from '../@types/fighting-context';
import { Trigger } from '../../trigger/trigger';
import { isActivatableTrigger } from '../../trigger/activatable-trigger';
import { EmpowermentSkillResults, Skill, SkillKind } from './skill';

/**
 * Multiplies the power of the next action attack of its owner by
 * `1 + rate`, once (`FightingCard.empower()`); a new one replaces it.
 */
export class EmpowermentSkill implements Skill {
  public readonly id = 'empowerment';

  constructor(
    public readonly name: string,
    private readonly rate: number,
    private readonly trigger: Trigger,
  ) {
    if (!(rate > 0)) {
      throw new Error(`EMPOWERMENT rate must be above 0, got ${rate}`);
    }
  }

  launch(source: FightingCard): EmpowermentSkillResults {
    source.empower(this.name, this.rate);

    return { skillKind: SkillKind.Empowerment, name: this.name };
  }

  isTriggered(triggerName: string): boolean {
    return this.trigger.isTriggered(triggerName);
  }

  activate(triggerId: string, context: FightingContext): void {
    if (isActivatableTrigger(this.trigger)) {
      this.trigger.activate(triggerId, context);
    }
  }
}
