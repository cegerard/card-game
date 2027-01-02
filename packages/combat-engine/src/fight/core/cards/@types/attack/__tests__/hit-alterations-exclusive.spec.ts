import type { BuffType } from '@card-game/shared-types';
import { HitAlterations } from '../hit-alterations';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../../fighting-card';
import { RandomizerFake } from '../../../../../../../test/helpers/randomizer-fake';

const fracture = (
  rate: number,
  { exclusiveId = 'fracture', type = 'defense' as BuffType } = {},
) =>
  new HitAlterations(
    [{ polarity: 'debuff', type, rate, duration: 1, exclusiveId }],
    new RandomizerFake(),
  );

const strike = (alterations: HitAlterations, defender: FightingCard) =>
  alterations.apply([
    {
      damage: 10,
      isCritical: false,
      dodge: false,
      defender,
      remainingHealth: defender.actualHealth,
    },
  ]);

describe('HitAlterations exclusiveId', () => {
  let target: FightingCard;

  beforeEach(() => {
    target = createFightingCard({ defense: 100, speed: 100 });
  });

  it('replaces a weaker alteration instead of adding to it', () => {
    strike(fracture(0.1), target);
    strike(fracture(0.2), target);

    expect(target.actualDefense).toBe(80);
  });

  it('tells which alteration it replaced', () => {
    strike(fracture(0.1), target);

    expect(strike(fracture(0.2), target).debuffs[0].replaced).toEqual([
      { type: 'defense', value: 10 },
    ]);
  });

  it('replaces nothing on a clean target', () => {
    expect(strike(fracture(0.1), target).debuffs[0].replaced).toEqual([]);
  });

  it('is refused under a stronger alteration', () => {
    strike(fracture(0.2), target);

    expect(strike(fracture(0.1), target).debuffs).toEqual([]);
  });

  it('keeps the stronger alteration it could not replace', () => {
    strike(fracture(0.2), target);
    strike(fracture(0.1), target);

    expect(target.actualDefense).toBe(80);
  });

  it('restarts the duration at equal strength', () => {
    strike(fracture(0.2), target);
    target.decreaseBuffAndDebuffDuration();
    strike(fracture(0.2), target);
    target.decreaseBuffAndDebuffDuration();

    expect(target.actualDefense).toBe(80);
  });

  it('leaves the running alteration in place when resisted', () => {
    const resistances = new RandomizerFake().setNextRandomValue(0.9);
    const resistant = createFightingCard({
      defense: 100,
      resistance: 100,
      randomizer: resistances,
    });
    strike(fracture(0.1), resistant);
    resistances.setNextRandomValue(0);
    strike(fracture(0.2), resistant);

    expect(resistant.actualDefense).toBe(90);
  });

  it('adds up with an alteration of another id', () => {
    strike(fracture(0.1), target);
    strike(fracture(0.2, { exclusiveId: 'other' }), target);

    expect(target.actualDefense).toBe(70);
  });

  it('leaves another stat altered under the same id', () => {
    strike(fracture(0.1, { type: 'speed' }), target);
    strike(fracture(0.2), target);

    expect(target.actualSpeed).toBe(90);
  });
});
