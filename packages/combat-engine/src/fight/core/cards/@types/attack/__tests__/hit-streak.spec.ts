import { HitStreak } from '../hit-streak';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../../fighting-card';
import { AttackResult } from '../../action-result/attack-result';

describe('HitStreak', () => {
  const streak = new HitStreak('Crocs', {
    type: 'accuracy',
    rate: 0.02,
    duration: 1,
    maxStacks: 3,
  });
  let attacker: FightingCard;

  const land = (hits: number, dodge = false) => {
    const defender = createFightingCard();
    const hit = { dodge, defender } as AttackResult;
    return streak.apply(attacker, Array(hits).fill(hit));
  };

  beforeEach(() => {
    attacker = createFightingCard({ accuracy: 100 });
  });

  it('adds a stack per landed hit', () => {
    land(2);

    expect(attacker.actualAccuracy).toBe(104);
  });

  it('reports only the stacks added under the cap', () => {
    expect(land(5)).toHaveLength(3);
  });

  it('ignores the dodged hits', () => {
    expect(land(1, true)).toEqual([]);
  });

  it('keeps the whole pile alive when a hit lands at the cap', () => {
    land(3);
    attacker.decreaseBuffAndDebuffDuration();
    land(1);
    attacker.decreaseBuffAndDebuffDuration();

    expect(attacker.actualAccuracy).toBe(106);
  });
});
