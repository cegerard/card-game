import { AttackInterceptedTrigger } from '../attack-intercepted';

describe('AttackInterceptedTrigger', () => {
  const trigger = new AttackInterceptedTrigger();

  it('fires when its owner intercepted a hit', () => {
    expect(trigger.isTriggered('attack-intercepted')).toBe(true);
  });

  it('ignores a hit its owner took for itself', () => {
    expect(trigger.isTriggered('damage-taken-guardian')).toBe(false);
  });
});
