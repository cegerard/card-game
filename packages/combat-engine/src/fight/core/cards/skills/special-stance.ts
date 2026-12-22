import { FightingContext } from '../@types/fighting-context';
import { FightingCard } from '../fighting-card';
import { BaseSpecial } from './special';
import { assertConcealmentDuration } from './concealment-duration';
import { SpecialResult } from '../@types/action-result/special-result';
import { StanceActivation } from '../@types/stance/stance';
import { Alteration } from '../@types/alteration/alteration';
import { ShieldApplication } from '../@types/shield/shield-application';
import { Battlefield } from '../@types/battlefield/battlefield';
import { DamageType } from '@card-game/shared-types';
import { TargetingCardStrategy } from '../../targeting-card-strategies/targeting-card-strategy';
import { round2 } from '../../../tools/round';

/** What the special grants its targets for `duration` turns besides alterations. */
export type AllyBoons = {
  targeting: TargetingCardStrategy;
  duration: number;
  /** Each hit of a target deals `rate` × the caster attack more, of that type; every cast adds to it. */
  hitDamage?: { rate: number; damageType: DamageType };
  /** Share of its special cost a target does not pay. */
  energyDiscount?: number;
};
import {
  BuffResult,
  DebuffResult,
} from '../@types/action-result/alteration-result';

/**
 * A special that strikes nobody: its caster enters a stance, and may alter
 * stats, shield and conceal itself for its duration, and lay a battlefield. Since it is no attack,
 * it does not lift a concealment, which is how a power can hide its caster.
 */
export class SpecialStance extends BaseSpecial {
  constructor(
    name: string,
    energyNeeded: number,
    private readonly stanceActivation: StanceActivation,
    private readonly alterations: Alteration[] = [],
    private readonly shieldApplication?: ShieldApplication,
    private readonly concealmentDuration?: number,
    private readonly battlefield?: Battlefield,
    private readonly boons?: AllyBoons,
  ) {
    super(name, energyNeeded);
    if (!stanceActivation) {
      throw new Error('SpecialStance requires a stanceActivation');
    }
    assertConcealmentDuration(concealmentDuration);
    if (boons && !boons.hitDamage && !boons.energyDiscount) {
      throw new Error('allyBoons needs a hitDamage or an energyDiscount');
    }
  }

  public launch(source: FightingCard, context: FightingContext): SpecialResult {
    const stanceStarted = source.activateStance(this.stanceActivation);
    const alterationResults = this.alterations.flatMap(
      (alteration) =>
        alteration.apply(source, context) as (BuffResult | DebuffResult)[],
    );
    const shieldResults = this.shieldApplication?.apply(source, context) ?? [];
    this.grantBoons(source, context);
    const concealmentStarted =
      this.concealmentDuration !== undefined
        ? source.conceal(this.name, this.concealmentDuration)
        : undefined;

    return {
      name: this.name,
      actionResults: [],
      alterationResults,
      shieldResults,
      stanceStarted,
      concealmentStarted,
      battlefield: this.battlefield?.deploy(source, context),
    };
  }

  public getSpecialKind(): string {
    return 'specialStance';
  }

  /** A target refusing support from the caster gets nothing. */
  private grantBoons(source: FightingCard, context: FightingContext): void {
    if (!this.boons) return;
    const { targeting, duration, hitDamage, energyDiscount } = this.boons;

    targeting
      .targetedCards(source, context.sourcePlayer, context.opponentPlayer)
      .filter((target) => !target.refusesSupportFrom(source))
      .forEach((target) => {
        if (hitDamage) {
          target.addHitDamageBonus(
            this.name,
            hitDamage.damageType,
            round2(hitDamage.rate * source.actualAttack),
            duration,
          );
        }
        if (energyDiscount)
          target.grantEnergyDiscount(energyDiscount, duration);
      });
  }
}
