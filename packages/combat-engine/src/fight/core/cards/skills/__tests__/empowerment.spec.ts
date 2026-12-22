import { StepKind } from '@card-game/shared-types';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { EmpowermentSkill } from '../empowerment';
import { TurnEnd } from '../../../trigger/turn-end';
import { skillResultsToSteps } from '../../../fight-simulator/skill-results-to-steps';

describe('EmpowermentSkill', () => {
  const skill = new EmpowermentSkill('Instinct', 0.5, new TurnEnd());

  it('empowers the next attack of its owner', () => {
    const owner = createFightingCard();
    skill.launch(owner);

    expect(owner.targetBonusAgainst(createFightingCard())).toBe(1.5);
  });

  it('reports its owner empowered', () => {
    const owner = createFightingCard();

    expect(skillResultsToSteps(owner, [skill.launch(owner)])).toEqual([
      {
        kind: StepKind.AttackEmpowered,
        name: 'Instinct',
        source: owner.identityInfo,
        cards: [owner.identityInfo],
      },
    ]);
  });

  it('rejects a rate of 0 or less', () => {
    expect(() => new EmpowermentSkill('Instinct', 0, new TurnEnd())).toThrow(
      'EMPOWERMENT rate must be above 0',
    );
  });
});
