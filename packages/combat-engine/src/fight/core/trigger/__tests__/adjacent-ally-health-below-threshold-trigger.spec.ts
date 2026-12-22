import { AdjacentAllyHealthBelowThresholdTrigger } from '../adjacent-ally-health-below-threshold-trigger';
import { createFightingCard } from '../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../cards/fighting-card';
import { FightingContext } from '../../cards/@types/fighting-context';
import { Player } from '../../player';

const THRESHOLD = 0.3;
const OWNER_ID = 'leader';

describe('AdjacentAllyHealthBelowThresholdTrigger', () => {
  let left: FightingCard;
  let right: FightingCard;
  let farAway: FightingCard;
  let context: FightingContext;
  let trigger: AdjacentAllyHealthBelowThresholdTrigger;

  function fire(card: FightingCard): boolean {
    const event = `ally-health-${card.id}`;
    trigger.activate(event, context);
    return trigger.isTriggered(event);
  }

  beforeEach(() => {
    const owner = createFightingCard({ id: OWNER_ID, health: 100 });
    left = createFightingCard({ id: 'left', health: 100 });
    right = createFightingCard({ id: 'right', health: 100 });
    farAway = createFightingCard({ id: 'far-away', health: 100 });
    context = {
      sourcePlayer: new Player('source', [left, owner, right, farAway]),
      opponentPlayer: new Player('opponent', [createFightingCard()]),
    };
    trigger = new AdjacentAllyHealthBelowThresholdTrigger(THRESHOLD, OWNER_ID);
  });

  it('fires when the ally on its left crosses the threshold', () => {
    left.addRealDamage(75);

    expect(fire(left)).toBe(true);
  });

  it('fires when the ally on its right crosses the threshold', () => {
    right.addRealDamage(75);

    expect(fire(right)).toBe(true);
  });

  it('ignores an ally standing further away', () => {
    farAway.addRealDamage(75);

    expect(fire(farAway)).toBe(false);
  });

  it('does not fire twice for the same crossing', () => {
    left.addRealDamage(75);
    fire(left);
    left.addRealDamage(5);

    expect(fire(left)).toBe(false);
  });

  it('keeps a dead neighbour position: the next card is no neighbour', () => {
    right.addRealDamage(100);
    farAway.addRealDamage(75);

    expect(fire(farAway)).toBe(false);
  });
});
