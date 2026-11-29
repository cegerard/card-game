import { card, dummy, named, useFight } from '../helpers/kit';

const wings = (shield: object) => ({
  kind: 'SUPPORT',
  name: 'Ailes de Cendre',
  event: 'next-action',
  targetingStrategy: 'all-allies',
  shield: { rate: 0.2, duration: 2, ...shield },
});

const caster = (skill: object) =>
  dummy('caster', {
    health: 500,
    skills: { ...dummy('caster').skills, others: [skill] },
  });

describe('SUPPORT shield basis', () => {
  const fight = useFight();
  const shieldOfAlly = async (shield: object) => {
    const steps = await fight(
      [caster(wings(shield)), dummy('ally', { health: 2000 })],
      [dummy('enemy')],
    );
    return named(steps, 'shield_applied', 'Ailes de Cendre')[0].targets.find(
      (t: any) => t.target.id === 'ally',
    );
  };

  it('sizes the shield on the caster max health by default', async () => {
    expect((await shieldOfAlly({})).points).toBe(100);
  });

  it('sizes the shield on each target max health with that basis', async () => {
    expect(await shieldOfAlly({ basis: 'target-max-health' })).toEqual({
      target: card('ally'),
      points: 400,
    });
  });

  it('refuses an unknown basis', async () => {
    const response = await fight
      .post([caster(wings({ basis: 'source-attack' }))], [dummy('enemy')])
      .expect(400);

    expect(response.body.message).toContainEqual(
      expect.stringContaining('shield.basis must be one of'),
    );
  });
});
