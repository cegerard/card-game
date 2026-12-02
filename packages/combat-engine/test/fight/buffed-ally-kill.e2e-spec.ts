import { card, dummy, named, useFight } from '../helpers/kit';

// The caster buffs the striker at its first action; the striker then kills
// the frail enemy standing in front of it.
const metamorphosis = {
  kind: 'SUPPORT',
  name: 'Métamorphose Partagée',
  event: 'next-action',
  targetingStrategy: 'strongest-ally',
  alterations: [{ type: 'attack', rate: 0.3, duration: 3, polarity: 'buff' }],
};
const harvest = {
  kind: 'ENERGY_GAIN',
  name: 'Récolte',
  event: 'buffed-ally-kill',
  amount: 3,
};

const caster = (others: object[]) =>
  dummy('caster', { skills: { ...dummy('caster').skills, others } });
const striker = dummy('striker', { attack: 100 });
const enemies = [dummy('tank'), dummy('frail', { health: 50 })];

describe('buffed-ally-kill', () => {
  const fight = useFight();
  const harvests = async (others: object[]) =>
    named(
      await fight([caster(others), striker], enemies),
      'energy_gained',
      'Récolte',
    );

  it('fires on the caster of a buff its bearer killed an enemy under', async () => {
    const [gained] = await harvests([metamorphosis, harvest]);

    expect(gained).toMatchObject({ card: card('caster'), amount: 3 });
  });

  it('stays silent when the killer carries no buff of the owner', async () => {
    expect(await harvests([harvest])).toEqual([]);
  });
});
