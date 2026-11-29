import { createFightingCard } from '../../../../../test/helpers/fighting-card';
import { SurviveSkill } from '../skills/survive';
import { FightingCard } from '../fighting-card';

describe('FightingCard survival of a heal over time', () => {
  let caster: FightingCard;
  let bearer: FightingCard;

  const lay = (survivalRate = 0.2, duration = 3, name = 'Cocon') =>
    bearer.receiveHealOverTime({
      name,
      source: caster,
      rate: 0.08,
      duration,
      survivalRate,
    });

  beforeEach(() => {
    caster = createFightingCard({});
    bearer = createFightingCard({ health: 1000, defense: 0, resistance: 0 });
    bearer.addRealDamage(500);
  });

  it('leaves the bearer of a fatal blow at its survival share of max health', () => {
    lay();
    bearer.applyFinalDamage(900);

    expect(bearer.actualHealth).toBe(200);
  });

  it('reports the blow survived under the heal name', () => {
    lay();

    expect(bearer.applyFinalDamage(900)).toMatchObject({
      survived: true,
      survivedSkillName: 'Cocon',
    });
  });

  it('raises a bearer already under its survival share up to it', () => {
    bearer.addRealDamage(400);
    lay();
    bearer.applyFinalDamage(900);

    expect(bearer.actualHealth).toBe(200);
  });

  it('saves its bearer once per fight', () => {
    lay();
    bearer.applyFinalDamage(900);
    lay();
    bearer.applyFinalDamage(900);

    expect(bearer.isDead()).toBe(true);
  });

  it('saves nobody once it ran out', () => {
    lay(0.2, 1);
    bearer.tickHealsOverTime();
    bearer.applyFinalDamage(900);

    expect(bearer.isDead()).toBe(true);
  });

  it('saves nobody cut off its allies support', () => {
    lay();
    bearer.blockSupport(2);
    bearer.applyFinalDamage(900);

    expect(bearer.isDead()).toBe(true);
  });

  it('holds an execution too', () => {
    lay();
    bearer.execute();

    expect(bearer.actualHealth).toBe(200);
  });

  it('goes before a SURVIVE of the bearer, kept for a later blow', () => {
    bearer = createFightingCard({
      health: 1000,
      resistance: 0,
      survive: new SurviveSkill('Instinct'),
    });
    lay();
    bearer.applyFinalDamage(2000);
    bearer.applyFinalDamage(2000);

    expect(bearer.actualHealth).toBe(1);
  });

  it('rejects a survival share outside ]0, 1]', () => {
    expect(() => lay(1.5)).toThrow(
      'A heal over time survival needs a share of max health in ]0, 1], got 1.5',
    );
  });
});
