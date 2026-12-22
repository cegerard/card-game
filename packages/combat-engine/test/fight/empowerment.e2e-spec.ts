import { dummy, hitsOn, useFight } from '../helpers/kit';

const instinct = {
  kind: 'EMPOWERMENT',
  name: 'Instinct',
  rate: 0.5,
  event: 'fight-start',
};

const hunter = (skill: object = instinct) =>
  dummy('hunter', {
    attack: 100,
    skills: { ...dummy('hunter').skills, others: [skill] },
  });

describe('EMPOWERMENT', () => {
  const fight = useFight();

  const damagesOnPrey = async () =>
    hitsOn(await fight([hunter()], [dummy('prey')]), 'prey').map(
      (hit) => hit.damage,
    );

  it('multiplies the next attack of its owner', async () => {
    expect((await damagesOnPrey())[0]).toBe(150);
  });

  it('is spent by that attack', async () => {
    expect((await damagesOnPrey())[1]).toBe(100);
  });

  it('reports its owner empowered', async () => {
    const steps = await fight([hunter()], [dummy('prey')]);

    expect(steps.find((s) => s.kind === 'attack_empowered')).toMatchObject({
      name: 'Instinct',
      cards: [{ id: 'hunter' }],
    });
  });

  it('refuses a rate of 0', async () => {
    await fight
      .post([hunter({ ...instinct, rate: 0 })], [dummy('prey')])
      .expect(400);
  });
});
