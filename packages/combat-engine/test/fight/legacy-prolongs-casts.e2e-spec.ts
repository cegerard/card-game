import { deathOf, dummy, useFight } from '../helpers/kit';

// The caster speeds its ally up for 3 turns, lays its battlefield, then falls
// under it: its legacy prolongs the battlefield, and the speed buff with it.

const ascension = (prolongsCasts: boolean) => ({
  kind: 'STANCE',
  name: 'Ascension',
  energy: 10,
  stanceActivation: { name: 'Phénix', duration: 3 },
  battlefield: {
    name: 'Brasier',
    duration: 3,
    legacy: { duration: 3, prolongsCasts },
  },
});
const metamorphosis = {
  kind: 'SUPPORT',
  name: 'Métamorphose',
  event: 'next-action',
  targetingStrategy: 'strongest-ally',
  alterations: [{ type: 'speed', rate: 0.2, duration: 3, polarity: 'buff' }],
};
const caster = (prolongsCasts: boolean) =>
  dummy('caster', {
    health: 350,
    skills: {
      ...dummy('caster').skills,
      special: ascension(prolongsCasts),
      others: [metamorphosis],
    },
  });
const enemy = dummy('enemy', { attack: 100 });

describe('battlefield legacy prolonging the casts of its caster', () => {
  const fight = useFight();
  // The ally actions between the caster death and the end of the speed buff
  const buffedActionsAfterDeath = async (prolongsCasts: boolean) => {
    const steps = await fight(
      [caster(prolongsCasts), dummy('ally', { attack: 10 })],
      [enemy],
    );
    const expiry = steps.findIndex(
      (s) => s.kind === 'buff_expired' && s.card.id === 'ally',
    );
    return steps
      .slice(deathOf(steps, 'caster'), expiry)
      .filter((s) => s.kind === 'attack' && s.attacker.id === 'ally').length;
  };

  it('keeps the buffs its caster laid for the legacy turns', async () => {
    expect(await buffedActionsAfterDeath(true)).toBe(5);
  });

  it('lets them run out on their own clock otherwise', async () => {
    expect(await buffedActionsAfterDeath(false)).toBe(2);
  });
});
