import { dummy, hitsOn, ofKind, useFight } from '../helpers/kit';

const mark = {
  type: 'WEAK_POINT',
  rate: 0,
  weakPoint: { name: 'Solar Mark', duration: 2, damageMultiplier: 1.15 },
};

// A stance special cast on the second action of the leader, laying `allies`
const leader = (allies: object) =>
  dummy('leader', {
    skills: {
      ...dummy('leader').skills,
      special: {
        kind: 'STANCE',
        name: 'Roar',
        energy: 10,
        stanceActivation: { name: 'Roar', duration: 2 },
        battlefield: { name: 'Pack', duration: 2, allies },
      },
    },
  });

const ally = dummy('ally', { attack: 100, criticalChance: 1 });

describe('Battlefield aura for the allies alone', () => {
  const fight = useFight();

  const steps = (allies: object) =>
    fight(
      [ally, leader({ excludesCaster: true, ...allies })],
      [dummy('enemy')],
    );

  it('leaves its caster out of its alterations', async () => {
    const buffs = ofKind(
      await steps({
        alterations: [{ type: 'attack', rate: 0.12, polarity: 'buff' }],
      }),
      'buff',
    );

    expect(buffs[0].alterations.map((a) => a.target.id)).toEqual(['ally']);
  });

  it('makes the hits of the allies lay its hit effects', async () => {
    const revealed = ofKind(
      await steps({ hitEffects: [mark] }),
      'weak_point_revealed',
    );

    expect(revealed[0]).toMatchObject({
      name: 'Solar Mark',
      source: { id: 'ally' },
    });
  });

  it('raises the critical damage of the allies', async () => {
    const damages = hitsOn(await steps({ criticalDamageRate: 0.4 }), 'enemy')
      .filter((hit) => hit.isCritical)
      .map((hit) => hit.damage);

    expect(damages.slice(0, 3)).toEqual([200, 200, 280]);
  });

  it('refuses a critical damage rate of 0', async () => {
    await fight
      .post([ally, leader({ criticalDamageRate: 0 })], [dummy('enemy')])
      .expect(400);
  });
});
