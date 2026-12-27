import { Player } from '../../../player';
import { FightingCard } from '../../../cards/fighting-card';
import { SeededRandomizer } from '../../../../tools/seeded-randomizer';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { SpeedWeightedCardSelector } from '../speed-weighted';

const SEEDS = Array.from({ length: 20 }, (_, seed) => seed);

describe('SpeedWeightedCardSelector turn order', () => {
  let slow: FightingCard;
  let fast: FightingCard;

  beforeEach(() => {
    slow = createFightingCard({ id: 'slow', speed: 50, health: 100 });
    fast = createFightingCard({ id: 'fast', speed: 100, health: 100 });
  });

  const selectorOf = (seed: number) =>
    new SpeedWeightedCardSelector(
      new Player('Player 1', [slow]),
      new Player('Player 2', [fast]),
      new SeededRandomizer(seed),
    );

  const turns = (selector: SpeedWeightedCardSelector, count: number) =>
    Array.from({ length: count }, () => selector.nextCards()[0]);

  const turnsOf = (card: FightingCard, played: FightingCard[]) =>
    played.filter((other) => other === card).length;

  it.each(SEEDS)('lets every card play early (seed %i)', (seed) => {
    expect(turns(selectorOf(seed), 3)).toContain(slow);
  });

  it('gives a card twice as fast twice the turns', () => {
    const played = turns(selectorOf(1), 30);

    expect(turnsOf(fast, played)).toBe(20);
  });

  it('counts a speed buff as soon as it lands', () => {
    const selector = selectorOf(1);
    turns(selector, 3);
    slow.applyBuff('speed', 1, 0);

    expect(turnsOf(slow, turns(selector, 10))).toBe(5);
  });

  it('counts a speed debuff as soon as it lands', () => {
    const selector = selectorOf(1);
    turns(selector, 3);
    fast.applyDebuff('speed', 0.5, 0);

    expect(turnsOf(fast, turns(selector, 10))).toBe(5);
  });

  it('never gives a turn to a dead card', () => {
    const selector = selectorOf(1);
    slow.addRealDamage(100);
    selector.notifyDeath(slow);

    expect(turns(selector, 10)).not.toContain(slow);
  });

  it('gives a revived card its turns back', () => {
    const selector = selectorOf(1);
    slow.addRealDamage(100);
    selector.notifyDeath(slow);
    slow.revive(0.5);

    expect(turns(selector, 3)).toContain(slow);
  });

  it('still lets a card without speed play', () => {
    slow = createFightingCard({ id: 'slow', speed: 0 });

    expect(turns(selectorOf(1), 101)).toContain(slow);
  });
});
