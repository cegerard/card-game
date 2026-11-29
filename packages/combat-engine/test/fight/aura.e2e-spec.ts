import { card, dummy, named, useFight } from '../helpers/kit';

// The enemy hits every card for 100 at each action, poisoning them for 30
// a turn: the aura neighbours of the keeper are wounded by their turn.
const flame = (fields: object = {}) => ({
  kind: 'AURA',
  name: 'Flamme de Vie',
  healRate: 0.05,
  statusDamageReduction: { rate: 0.5, statuses: ['poison', 'bleed'] },
  ...fields,
});

const keeper = (aura: object, health = 1000) =>
  dummy('keeper', {
    health,
    skills: { ...dummy('keeper').skills, others: [aura] },
  });

const enemy = dummy('enemy', {
  attack: 100,
  skills: {
    ...dummy('enemy').skills,
    simpleAttack: {
      name: 'Onde',
      damages: [{ type: 'PHYSICAL', rate: 1 }],
      targetingStrategy: 'target-all',
      effects: [{ type: 'POISON', rate: 0.3, level: 2 }],
    },
  },
});

const team = (keeperCard: object) => [
  dummy('left', { health: 1000 }),
  keeperCard,
  dummy('right', { health: 1000 }),
  dummy('far', { health: 1000 }),
];

describe('AURA', () => {
  const fight = useFight();
  const cast = (aura: object = flame(), health?: number) =>
    fight(team(keeper(aura, health)), [enemy]);
  const auraHeals = (steps: any[]) => named(steps, 'healing', 'Flamme de Vie');
  const firstPoisonTick = (steps: any[], id: string) =>
    steps.find(
      (s) =>
        s.kind === 'state_effect' && s.type === 'poison' && s.card.id === id,
    );

  it('heals a neighbour of its owner at the start of its turn', async () => {
    const steps = await cast();

    expect(auraHeals(steps)[0].heal[0]).toMatchObject({
      target: card('right'),
      healed: 50,
    });
  });

  it('heals right before the neighbour acts', async () => {
    const steps = await cast();
    const heal = steps.indexOf(auraHeals(steps)[0]);

    expect(steps[heal + 1].attacker).toEqual(card('right'));
  });

  it('only heals the two neighbours of its owner', async () => {
    const steps = await cast();
    const healed = auraHeals(steps).map((s) => s.heal[0].target.id);

    expect([...new Set(healed)].sort()).toEqual(['left', 'right']);
  });

  it('fades with its owner', async () => {
    expect(auraHeals(await cast(flame(), 100))).toEqual([]);
  });

  it('softens the poison ticks of a neighbour', async () => {
    expect(firstPoisonTick(await cast(), 'right').damage).toBe(15);
  });

  it('leaves the poison ticks of a card two places away whole', async () => {
    expect(firstPoisonTick(await cast(), 'far').damage).toBe(30);
  });

  const refusal = async (aura: object) =>
    (await fight.post(team(keeper(aura)), [enemy]).expect(400)).body.message;

  it('refuses an aura doing nothing', async () => {
    const aura = { kind: 'AURA', name: 'Flamme de Vie' };

    expect(await refusal(aura)).toBe(
      'An aura needs a heal rate above 0 or a status damage reduction',
    );
  });

  it('refuses to reduce a status dealing no damage over time', async () => {
    const statusDamageReduction = { rate: 0.5, statuses: ['freeze'] };

    expect(await refusal(flame({ statusDamageReduction }))).toBe(
      'An aura only reduces damage-over-time statuses, not: freeze',
    );
  });

  it('refuses a heal rate on another kind', async () => {
    const shield = { kind: 'SURVIVE', name: 'Cocon', healRate: 0.05 };

    expect(await refusal(shield)).toBe('SURVIVE skill cannot carry: healRate');
  });
});
