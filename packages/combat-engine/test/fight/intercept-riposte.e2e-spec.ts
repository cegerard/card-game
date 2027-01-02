import { card, dummy, named, ofKind, useFight } from '../helpers/kit';

const protection = {
  kind: 'PROTECTION',
  name: 'Bulwark',
  event: 'fight-start',
  targetingStrategy: 'linked-ally',
  targetCardId: 'ward',
  duration: 200,
};
const riposte = {
  kind: 'CONDITIONAL_ATTACK',
  name: 'Riposte',
  event: 'attack-intercepted',
  damages: [{ type: 'EARTH', rate: 0.6 }],
  targetingStrategy: 'last-attacker-of-ally',
  targetCardId: 'guardian',
};
// A buff that lasts until the riposte has run out
const resolve = {
  kind: 'ALTERATION',
  name: 'Resolve',
  event: 'fight-start',
  polarity: 'buff',
  buffType: 'defense',
  rate: 0.5,
  duration: 0,
  targetingStrategy: 'self',
  terminationEvent: 'spent',
};

const withSkills = (id: string, skills: object, overrides: object = {}) =>
  dummy(id, { ...overrides, skills: { ...dummy(id).skills, ...skills } });
const guardian = (overrides: object = {}) =>
  withSkills(
    'guardian',
    { others: [protection, riposte] },
    { attack: 100, ...overrides },
  );
const ward = dummy('ward');

// Faces the ward, behind a harmless card facing the guardian
const bystander = dummy('bystander');
const striker = (overrides: object = {}) =>
  dummy('striker', { attack: 10, ...overrides });
const flurry = {
  simpleAttack: undefined,
  multipleAttack: {
    name: 'Flurry',
    hits: 3,
    damages: [{ type: 'PHYSICAL', rate: 1 }],
    targetingStrategy: 'position-based',
  },
};

describe('attack-intercepted through POST /fight', () => {
  const fight = useFight();

  const against = (foe: object, tank = guardian()) =>
    fight([tank, ward], [bystander, foe]);
  const ripostes = (steps: any[]) => named(steps, 'attack', 'Riposte');
  const attacksOf = (steps: any[], id: string) =>
    ofKind(steps, 'attack').filter((s) => s.attacker.id === id);

  it('strikes the attacker back right after the interception', async () => {
    const steps = await against(striker());
    const intercepted = steps.findIndex((s) => s.kind === 'attack_intercepted');

    expect(steps[intercepted + 1]).toMatchObject({
      name: 'Riposte',
      attacker: card('guardian'),
      damages: [{ defender: card('striker'), damage: 60 }],
    });
  });

  it('answers each hit of a flurry', async () => {
    const steps = await against(withSkills('striker', flurry, { attack: 10 }));

    expect(ripostes(steps)).toHaveLength(
      3 * attacksOf(steps, 'striker').length,
    );
  });

  it('stays silent on a hit aimed at the guardian', async () => {
    const steps = await fight([guardian(), ward], [striker()]);

    expect(ripostes(steps)).toEqual([]);
  });

  it('answers an area attack once, for the ward', async () => {
    const simpleAttack = {
      name: 'Wave',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      targetingStrategy: 'target-all',
    };
    const steps = await against(
      withSkills('striker', { simpleAttack }, { attack: 10 }),
    );

    expect(ripostes(steps)).toHaveLength(attacksOf(steps, 'striker').length);
  });

  it('stays silent on a dodged hit', async () => {
    const steps = await against(
      striker({ accuracy: 1 }),
      guardian({ agility: 5000 }),
    );

    expect([
      ofKind(steps, 'attack_intercepted').length > 0,
      ripostes(steps).length,
    ]).toEqual([true, 0]);
  });

  it('stays silent when the hit kills the guardian', async () => {
    const steps = await against(striker({ attack: 20000 }));

    expect(ripostes(steps)).toEqual([]);
  });

  it('reports the death of an attacker it kills', async () => {
    const steps = await against(striker({ health: 50 }));

    expect(steps[steps.indexOf(ripostes(steps)[0]) + 1]).toMatchObject({
      kind: 'status_change',
      status: 'dead',
      card: card('striker'),
    });
  });

  it('leaves a fallen attacker alone for the rest of its flurry', async () => {
    const foe = withSkills('striker', flurry, { attack: 10, health: 50 });

    expect(ripostes(await against(foe))).toHaveLength(1);
  });

  it('ends the buffs bound to a riposte that ran out', async () => {
    const limited = { ...riposte, activationLimit: 1, endEvent: 'spent' };
    const others = [protection, resolve, limited];
    const steps = await against(striker(), withSkills('guardian', { others }));

    expect(ofKind(steps, 'buff_removed')[0]).toMatchObject({
      eventName: 'spent',
    });
  });

  it('is heard by the guardian alone', async () => {
    const watcher = withSkills('ward', { others: [riposte] });
    const steps = await fight(
      [withSkills('guardian', { others: [protection] }), watcher],
      [bystander, striker()],
    );

    expect(ripostes(steps)).toEqual([]);
  });
});
