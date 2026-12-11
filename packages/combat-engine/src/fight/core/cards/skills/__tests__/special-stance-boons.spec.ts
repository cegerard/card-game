import { DamageType } from '@card-game/shared-types';
import { SpecialStance } from '../special-stance';
import { AllAllies } from '../../../targeting-card-strategies/all-allies';
import { Player } from '../../../player';
import { createFightingCard } from '../../../../../../test/helpers/fighting-card';
import { FightingCard } from '../../fighting-card';

const ROAR = { name: 'Rugissement', duration: 2 };

describe('SpecialStance boons', () => {
  let caster: FightingCard;
  let ally: FightingCard;
  let enemy: FightingCard;

  const roar = (boons: object) =>
    new SpecialStance(
      'Rugissement',
      60,
      ROAR,
      [],
      undefined,
      undefined,
      undefined,
      {
        targeting: new AllAllies(),
        duration: 2,
        ...boons,
      },
    );
  const context = () => ({
    sourcePlayer: new Player('p1', [caster, ally]),
    opponentPlayer: new Player('p2', [enemy]),
  });
  const flames = { hitDamage: { rate: 0.6, damageType: DamageType.FIRE } };

  beforeEach(() => {
    caster = createFightingCard({ attack: 85 });
    ally = createFightingCard({
      skills: { special: { kind: 'specialAttack', energy: 60 } },
    });
    enemy = createFightingCard({ defense: 0 });
  });

  it('makes each hit of the allies deal a share of the caster attack more', () => {
    roar(flames).launch(caster, context());

    expect(ally.hitBonusDamageAgainst(enemy)).toBe(51);
  });

  it('adds up on every cast', () => {
    roar(flames).launch(caster, context());
    roar(flames).launch(caster, context());

    expect(ally.hitBonusDamageAgainst(enemy)).toBe(102);
  });

  it('leaves out the cards its targeting leaves out', () => {
    roar(flames).launch(caster, context());

    expect(caster.hitBonusDamageAgainst(enemy)).toBe(0);
  });

  it('lowers the special cost of the allies', () => {
    roar({ energyDiscount: 0.2 }).launch(caster, context());
    ally.gainEnergy(48);

    expect(ally.isSpecialReady()).toBe(true);
  });

  it('reaches no ally under a support block', () => {
    ally.blockSupport(2);
    roar(flames).launch(caster, context());

    expect(ally.hitBonusDamageAgainst(enemy)).toBe(0);
  });
});
