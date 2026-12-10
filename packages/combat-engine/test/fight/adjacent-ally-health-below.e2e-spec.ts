import { dummy, ofKind, useFight } from '../helpers/kit';

const rally = {
  kind: 'ENERGY_GAIN',
  name: 'Rally',
  amount: 30,
  event: 'adjacent-ally-health-below',
  activationCondition: { type: 'health-threshold', threshold: 0.3 },
};

const leader = dummy('leader', {
  skills: { ...dummy('leader').skills, others: [rally] },
});

// The leader stands second; only the ally at `beaten` is frail, and only the
// enemy facing it hits: 400 a hit brings 1000 health under 30% at the 2nd hit.
const allies = (beaten: number) =>
  ['left', 'leader', 'right', 'far'].map((id, position) =>
    id === 'leader'
      ? leader
      : dummy(id, { health: position === beaten ? 1000 : 100000 }),
  );
const enemies = (beaten: number) =>
  [0, 1, 2, 3].map((position) =>
    dummy(`enemy-${position}`, { attack: position === beaten ? 400 : 0 }),
  );

describe('adjacent-ally-health-below', () => {
  const fight = useFight();

  const rallies = async (beaten: number) =>
    ofKind(await fight(allies(beaten), enemies(beaten)), 'energy_gained');

  it('fires when the ally on the left of its owner falls under the threshold', async () => {
    expect(await rallies(0)).toHaveLength(1);
  });

  it('fires when the ally on the right of its owner falls under the threshold', async () => {
    expect(await rallies(2)).toHaveLength(1);
  });

  it('ignores an ally standing further away', async () => {
    expect(await rallies(3)).toEqual([]);
  });

  it('refuses the trigger without a threshold', async () => {
    const { activationCondition: _, ...noThreshold } = rally;
    const alone = dummy('leader', {
      skills: { ...dummy('leader').skills, others: [noThreshold] },
    });

    await fight.post([alone], [dummy('enemy')]).expect(400);
  });
});
