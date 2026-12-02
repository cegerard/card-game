import { TransformationSkill } from '../transformation';
import { HealthThresholdCondition } from '../../@types/skill-activation-conditions/health-threshold-condition';
import { AnyAllyDeathTrigger } from '../../../trigger/any-ally-death';
import { Player } from '../../../player';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../fighting-card';
import { FightingContext } from '../../@types/fighting-context';

describe('TransformationSkill set off by its event only', () => {
  let owner: FightingCard;
  let skill: TransformationSkill;
  let context: FightingContext;

  beforeEach(() => {
    skill = new TransformationSkill({
      name: 'Ascension du Phénix',
      activationCondition: new HealthThresholdCondition('above', 0.4),
      duration: 3,
      activationTrigger: new AnyAllyDeathTrigger(),
      eventOnly: true,
    });
    owner = createFightingCard({ health: 1000, extraSkills: [skill] });
    context = {
      sourcePlayer: new Player('p1', [owner]),
      opponentPlayer: new Player('p2', [createFightingCard()]),
    };
  });

  it('is never set off by its owner health', () => {
    expect(skill.onHealthChanged(owner)).toBe(false);
  });

  it('fires on its event while its owner health meets the condition', () => {
    expect(owner.launchSkills('any-ally-death', context)).toHaveLength(1);
  });

  it('stays silent on its event while its owner health fails the condition', () => {
    owner.addRealDamage(700);

    expect(owner.launchSkills('any-ally-death', context)).toEqual([]);
  });

  it('fires at exactly the threshold with the at-least operator', () => {
    const atLeast = new TransformationSkill({
      name: 'Ascension du Phénix',
      activationCondition: new HealthThresholdCondition('at-least', 0.4),
      duration: 3,
      activationTrigger: new AnyAllyDeathTrigger(),
      eventOnly: true,
    });
    const phoenix = createFightingCard({
      health: 1000,
      extraSkills: [atLeast],
    });
    phoenix.addRealDamage(600);

    expect(phoenix.launchSkills('any-ally-death', context)).toHaveLength(1);
  });

  it('can still fire once its owner health meets the condition again', () => {
    owner.addRealDamage(700);
    owner.launchSkills('any-ally-death', context);
    owner.heal(500);

    expect(owner.launchSkills('any-ally-death', context)).toHaveLength(1);
  });
});
