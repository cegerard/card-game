import { dummy, ofKind, useFight } from '../helpers/kit';

const designate = {
  kind: 'AFFLICTION',
  name: 'Designate',
  event: 'turn-start',
  targetingStrategy: 'lowest-health-enemy',
  effect: { type: 'VULNERABILITY', damageType: 'FIRE', rate: 0.3, duration: 2 },
};

const leader = dummy('leader', {
  skills: { ...dummy('leader').skills, others: [designate] },
});

describe('lowest-health-enemy targeting', () => {
  const fight = useFight();

  it('targets the enemy with the fewest health points', async () => {
    const steps = await fight(
      [leader],
      [dummy('sturdy', { health: 9000 }), dummy('frail', { health: 3000 })],
    );

    expect(ofKind(steps, 'vulnerability_applied')[0].card.id).toBe('frail');
  });
});
