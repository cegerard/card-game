import { ShieldApplication } from '../shield-application';
import { createFightingCard } from '../../../../../../../test/helpers/fighting-card';
import { Player } from '../../../../player';
import { AllOwnerCards } from '../../../../targeting-card-strategies/all-owner-cards';

const cardAt = (ratio: number, health = 1000) => {
  const card = createFightingCard({ health });
  card.addRealDamage(health * (1 - ratio));
  return card;
};

describe('ShieldApplication', () => {
  const source = cardAt(0.5);

  const pointsOn = (ally = source, woundedRate?: number) =>
    new ShieldApplication(0.25, 2, new AllOwnerCards(), woundedRate)
      .apply(source, {
        sourcePlayer: new Player('p1', [source, ally]),
        opponentPlayer: new Player('p2', []),
      })
      .pop().shield.points;

  it('gives the wounded rate to an ally worse off than the caster', () => {
    expect(pointsOn(cardAt(0.25), 0.4)).toBe(400);
  });

  it('keeps the base rate for an ally as wounded as the caster', () => {
    expect(pointsOn(cardAt(0.5), 0.4)).toBe(250);
  });

  it('keeps the base rate for an ally better off than the caster', () => {
    expect(pointsOn(cardAt(0.75), 0.4)).toBe(250);
  });

  it('compares health ratios, not health points', () => {
    expect(pointsOn(cardAt(0.75, 100), 0.4)).toBe(25);
  });

  it('keeps the base rate for the caster itself', () => {
    expect(pointsOn(source, 0.4)).toBe(250);
  });

  it('keeps the base rate for a wounded ally without a wounded rate', () => {
    expect(pointsOn(cardAt(0.25))).toBe(250);
  });
});
