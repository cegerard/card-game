import { createFightingCard } from '../../../../../test/helpers/fighting-card';
import { Player } from '../../player';
import { LowestHealthEnemyStrategy } from '../lowest-health-enemy';
import { FightingCard } from '../../cards/fighting-card';

describe('LowestHealthEnemyStrategy', () => {
  const strategy = new LowestHealthEnemyStrategy();
  let caster: FightingCard;

  const targets = (...enemies: FightingCard[]) =>
    strategy.targetedCards(
      caster,
      new Player('p1', [caster]),
      new Player('p2', enemies),
    );

  beforeEach(() => {
    caster = createFightingCard();
  });

  it('targets the enemy with the fewest health points', () => {
    const big = createFightingCard({ health: 900 });
    const small = createFightingCard({ health: 300 });

    expect(targets(big, small)).toEqual([small]);
  });

  it('keeps deck order on a tie', () => {
    const first = createFightingCard({ health: 300 });
    const second = createFightingCard({ health: 300 });

    expect(targets(first, second)).toEqual([first]);
  });

  it('skips a dead enemy', () => {
    const dead = createFightingCard({ health: 300 });
    const alive = createFightingCard({ health: 900 });
    dead.addRealDamage(300);

    expect(targets(dead, alive)).toEqual([alive]);
  });

  it('skips a concealed enemy', () => {
    const hidden = createFightingCard({ health: 300 });
    const seen = createFightingCard({ health: 900 });
    hidden.conceal('Dive');

    expect(targets(hidden, seen)).toEqual([seen]);
  });
});
