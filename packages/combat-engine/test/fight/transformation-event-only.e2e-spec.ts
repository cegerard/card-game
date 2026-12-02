import { card, dummy, ofKind, useFight } from '../helpers/kit';

// The enemy hits every card for 300: its first hit kills the frail ally and
// leaves a phoenix of 500 health points at 40% exactly.
const ascension = (fields: object = {}) => ({
  kind: 'TRANSFORMATION',
  name: 'Ascension du Phénix',
  duration: 3,
  activationEvent: 'any-ally-death',
  eventOnly: true,
  activationCondition: {
    type: 'health-threshold',
    operator: 'at-least',
    threshold: 0.4,
  },
  ...fields,
});

const phoenix = (health: number, skill: object = ascension()) =>
  dummy('phoenix', {
    health,
    skills: { ...dummy('phoenix').skills, others: [skill] },
  });

const enemy = dummy('enemy', {
  attack: 300,
  skills: {
    ...dummy('enemy').skills,
    simpleAttack: {
      name: 'Onde',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      targetingStrategy: 'target-all',
    },
  },
});

const frail = dummy('frail', { health: 100 });

describe('TRANSFORMATION set off by its event only', () => {
  const fight = useFight();
  const transformations = async (team: object[]) =>
    ofKind(await fight(team, [enemy]), 'transformation_started');

  it('transforms at an ally death while its owner health is above the threshold', async () => {
    const [started] = await transformations([phoenix(1000), frail]);

    expect(started.card).toEqual(card('phoenix'));
  });

  it('transforms at an ally death while its owner health is at the threshold', async () => {
    const [started] = await transformations([phoenix(500), frail]);

    expect(started.card).toEqual(card('phoenix'));
  });

  it('stays silent at an ally death while its owner health is under the threshold', async () => {
    expect(await transformations([phoenix(450), frail])).toEqual([]);
  });

  it('is never set off by its owner health alone', async () => {
    expect(await transformations([phoenix(1000)])).toEqual([]);
  });

  it('refuses eventOnly without an activation event', async () => {
    const skill = ascension({ activationEvent: undefined });
    const response = await fight
      .post([phoenix(1000, skill)], [enemy])
      .expect(400);

    expect(response.body.message).toBe(
      'TRANSFORMATION eventOnly needs an activationEvent',
    );
  });
});
