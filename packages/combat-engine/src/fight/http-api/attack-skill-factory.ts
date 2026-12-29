import { Randomizer } from '../core/randomizer';
import {
  BleedStackBonusDto,
  DamageTypeBonusDto,
  TargetStatusBonusDto,
  EnergyRefundDto,
  ExecutionDto,
  FightingCardDto,
  BattlefieldBonusDto,
  HealthyAttackerBonusDto,
} from './dto/fight-data.dto';
import { BattlefieldBonus } from '../core/cards/@types/attack/battlefield-bonus';
import { SimpleAttack } from '../core/cards/skills/simple-attack';
import { buildTargetingStrategy } from './targeting-strategy-factory';
import { BleedStackBonus } from '../core/cards/@types/attack/bleed-stack-bonus';
import { ConcealedBonus } from '../core/cards/@types/attack/concealed-bonus';
import { FrozenTargetBonus } from '../core/cards/@types/attack/frozen-target-bonus';
import { HealthyAttackerBonus } from '../core/cards/@types/attack/healthy-attacker-bonus';
import { PoisonedTargetBonus } from '../core/cards/@types/attack/poisoned-target-bonus';
import { DamageTypeBonus } from '../core/cards/@types/attack/damage-type-bonus';
import { EnergyRefund } from '../core/cards/@types/attack/energy-refund';
import { DamageComposition } from '../core/cards/@types/damage/damage-composition';
import { MultipleAttack } from '../core/cards/skills/multiple-attack';
import { AttackSkill } from '../core/cards/skills/attack-skill';
import { HitStreak } from '../core/cards/@types/attack/hit-streak';
import { Execution } from '../core/cards/@types/attack/execution';
import { buildEffects } from './attack-effect-factory';
import {
  asBadRequest,
  buildHitAlterations,
  requireElement,
} from './skill-wiring-factory';

export function buildAttackSkill(
  skills: FightingCardDto['skills'],
  randomizer: Randomizer,
): AttackSkill {
  if (skills.multipleAttack) {
    const ma = skills.multipleAttack;
    const maDamages = ma.damages.map(
      (d) => new DamageComposition(d.type, d.rate),
    );
    const maEffects = buildEffects(ma.effects, randomizer);
    const maComboFinisher = ma.comboFinisher
      ? ma.comboFinisher.map((d) => new DamageComposition(d.type, d.rate))
      : undefined;
    return new MultipleAttack(
      ma.name,
      ma.hits,
      maDamages,
      buildTargetingStrategy(ma.targetingStrategy),
      ma.amplifier ?? 0,
      maEffects,
      maComboFinisher,
      buildEffects(ma.comboFinisherEffects, randomizer),
      buildDamageBonuses(ma),
    );
  }

  const sa = skills.simpleAttack;
  if (!sa) {
    throw new Error('Either simpleAttack or multipleAttack must be provided');
  }
  const saEffects = buildEffects(sa.effects, randomizer);
  const damages = sa.damages.map((d) => new DamageComposition(d.type, d.rate));
  return new SimpleAttack(
    sa.name,
    damages,
    buildTargetingStrategy(sa.targetingStrategy),
    saEffects,
    buildDamageBonuses(sa),
    undefined,
    undefined,
    undefined,
    buildHitAlterations(sa.hitAlterations, randomizer),
    undefined,
    sa.hitStreak && new HitStreak(sa.name, sa.hitStreak),
  );
}

export function buildEnergyRefund(
  dto: EnergyRefundDto | undefined,
): EnergyRefund | undefined {
  if (!dto) return undefined;

  return new EnergyRefund(dto.amount, dto.minAccuracyMargin);
}

export function buildExecution(dto?: ExecutionDto): Execution | undefined {
  return dto && asBadRequest(() => new Execution(dto.threshold));
}

export function buildDamageBonuses(attack: {
  bleedStackBonus?: BleedStackBonusDto;
  concealedBonus?: DamageTypeBonusDto;
  frozenTargetBonus?: TargetStatusBonusDto;
  poisonedTargetBonus?: TargetStatusBonusDto;
  battlefieldBonus?: BattlefieldBonusDto;
  healthyAttackerBonus?: HealthyAttackerBonusDto;
}): DamageTypeBonus[] {
  const {
    bleedStackBonus,
    concealedBonus,
    frozenTargetBonus,
    poisonedTargetBonus,
    battlefieldBonus,
    healthyAttackerBonus,
  } = attack;
  const bonuses: DamageTypeBonus[] = [];

  if (bleedStackBonus) {
    bonuses.push(
      new BleedStackBonus(
        bleedStackBonus.minStacks,
        bleedStackBonus.damageType,
        bleedStackBonus.multiplier,
      ),
    );
  }
  if (concealedBonus) {
    bonuses.push(
      new ConcealedBonus(concealedBonus.damageType, concealedBonus.multiplier),
    );
  }
  if (frozenTargetBonus) {
    bonuses.push(
      new FrozenTargetBonus(
        frozenTargetBonus.damageType,
        frozenTargetBonus.multiplier,
      ),
    );
  }
  if (poisonedTargetBonus) {
    bonuses.push(
      new PoisonedTargetBonus(
        poisonedTargetBonus.damageType,
        poisonedTargetBonus.multiplier,
      ),
    );
  }
  if (battlefieldBonus) {
    bonuses.push(
      new BattlefieldBonus(
        requireElement(battlefieldBonus.element),
        battlefieldBonus.damageType,
        battlefieldBonus.multiplier,
      ),
    );
  }
  if (healthyAttackerBonus) {
    const { threshold, damageType, multiplier } = healthyAttackerBonus;
    bonuses.push(
      asBadRequest(
        () => new HealthyAttackerBonus(threshold, damageType, multiplier),
      ),
    );
  }

  return bonuses;
}
