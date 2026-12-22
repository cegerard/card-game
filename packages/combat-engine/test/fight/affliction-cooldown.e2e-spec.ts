import { actionsOf, dummy, ofKind, useFight } from '../helpers/kit';

const assault = {
  kind: 'AFFLICTION',
  name: 'Assault',
  event: 'turn-start',
  targetingStrategy: 'position-based',
  interval: 3,
  requiresAlly: true,
  effect: { type: 'VULNERABILITY', damageType: 'FIRE', rate: 0.3, duration: 2 },
};

const leader = (skill: object = assault) =>
  dummy('leader', { skills: { ...dummy('leader').skills, others: [skill] } });

describe('AFFLICTION with interval and requiresAlly', () => {
  const fight = useFight();

  const beforeFirstAffliction = (steps: any[]) =>
    steps.slice(
      0,
      steps.findIndex((s) => s.kind === 'vulnerability_applied'),
    );

  it('waits its interval before the first affliction', async () => {
    const steps = await fight([leader(), dummy('ally')], [dummy('enemy')]);

    expect(actionsOf(beforeFirstAffliction(steps), 'leader')).toHaveLength(2);
  });

  it('waits its interval again between two afflictions', async () => {
    const steps = await fight([leader(), dummy('ally')], [dummy('enemy')]);
    const second = steps.slice(
      steps.findIndex((s) => s.kind === 'vulnerability_applied') + 1,
    );

    expect(actionsOf(beforeFirstAffliction(second), 'leader')).toHaveLength(3);
  });

  it('never fires while its owner stands alone', async () => {
    const steps = await fight([leader()], [dummy('enemy')]);

    expect(ofKind(steps, 'vulnerability_applied')).toEqual([]);
  });

  it('refuses requiresAlly on another kind', async () => {
    const buff = {
      kind: 'ALTERATION',
      name: 'Buff',
      event: 'turn-start',
      targetingStrategy: 'self',
      buffType: 'attack',
      polarity: 'buff',
      rate: 0.1,
      duration: 1,
      requiresAlly: true,
    };

    await fight.post([leader(buff)], [dummy('enemy')]).expect(400);
  });
});
