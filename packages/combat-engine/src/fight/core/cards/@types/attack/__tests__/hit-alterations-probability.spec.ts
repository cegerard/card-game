import { HitAlterations } from '../hit-alterations';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../../fighting-card';
import { AttackResult } from '../../action-result/attack-result';
import { Randomizer } from '../../../../randomizer';

const hit = (defender: FightingCard): AttackResult => ({
  damage: 10,
  isCritical: false,
  dodge: false,
  defender,
  remainingHealth: defender.actualHealth,
});

const rolls = (...values: number[]): Randomizer => ({
  random: () => values.shift(),
  random_int_between: () => 0,
});

const fracture = (probability: number, randomizer: Randomizer) =>
  new HitAlterations(
    [
      {
        polarity: 'debuff',
        type: 'defense',
        rate: 0.1,
        duration: 2,
        probability,
      },
    ],
    randomizer,
  );

describe('HitAlterations probability', () => {
  let first: FightingCard;
  let second: FightingCard;

  beforeEach(() => {
    first = createFightingCard({ defense: 100 });
    second = createFightingCard({ defense: 100 });
  });

  it('lands under the probability', () => {
    fracture(0.3, rolls(0.29)).apply([hit(first)]);

    expect(first.actualDefense).toBe(90);
  });

  it('fails at the probability', () => {
    expect(fracture(0.3, rolls(0.3)).apply([hit(first)]).debuffs).toEqual([]);
  });

  it('rolls for each defender', () => {
    const { debuffs } = fracture(0.3, rolls(0.9, 0.1)).apply([
      hit(first),
      hit(second),
    ]);

    expect(debuffs.map((d) => d.target.id)).toEqual([second.id]);
  });

  it('rolls once for a defender hit several times', () => {
    const { debuffs } = fracture(0.3, rolls(0.9, 0.1)).apply([
      hit(first),
      hit(first),
    ]);

    expect(debuffs).toEqual([]);
  });

  it.each([-0.1, 1.1])('rejects a probability of %s', (probability) => {
    expect(() => fracture(probability, rolls())).toThrow(
      `HitAlterations probability must be within [0, 1], got ${probability}`,
    );
  });
});
