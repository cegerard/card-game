import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { EnergyGainSkill } from '../energy-gain';
import { AllySkillUsedTrigger } from '../../../trigger/ally-skill-used';
import { skillResultsToSteps } from '../../../fight-simulator/skill-results-to-steps';
import { AllyHealthBelowThresholdTrigger } from '../../../trigger/ally-health-below-threshold-trigger';
import { Player } from '../../../player';

describe('EnergyGainSkill', () => {
  const skill = new EnergyGainSkill('Souffle', 3, new AllySkillUsedTrigger());

  it('fills the gauge of its owner', () => {
    const owner = createFightingCard();
    skill.launch(owner);

    expect(owner.actualEnergy).toBe(3);
  });

  it('fires on an ally skill', () => {
    expect(skill.isTriggered('ally-skill-used')).toBe(true);
  });

  it('reports nothing on a full gauge', () => {
    const owner = createFightingCard();
    owner.gainEnergy(Number.MAX_SAFE_INTEGER);

    expect(skillResultsToSteps(owner, [skill.launch(owner)])).toEqual([]);
  });

  it('fires on an event its trigger has to observe first', () => {
    const ally = createFightingCard({ id: 'ally', health: 100 });
    const context = {
      sourcePlayer: new Player('P1', [ally]),
      opponentPlayer: new Player('P2', [createFightingCard()]),
    };
    const watcher = new EnergyGainSkill(
      'Ralliement',
      30,
      new AllyHealthBelowThresholdTrigger('ally', 0.3),
    );
    ally.addRealDamage(80);
    watcher.activate('ally-health-ally', context);

    expect(watcher.isTriggered('ally-health-ally')).toBe(true);
  });

  it('rejects an amount below 1', () => {
    expect(
      () => new EnergyGainSkill('Souffle', 0, new AllySkillUsedTrigger()),
    ).toThrow('ENERGY_GAIN amount must be an integer >= 1');
  });
});
