import { BadRequestException } from '@nestjs/common';
import { SkillKind } from '@card-game/shared-types';
import { OtherSkillDto } from './dto/fight-data.dto';
import { Randomizer } from '../core/randomizer';
import { SurviveSkill } from '../core/cards/skills/survive';
import { DamageReductionSkill } from '../core/cards/skills/damage-reduction';
import { DodgeBonusDenialSkill } from '../core/cards/skills/dodge-bonus-denial';
import { BleedStackScalingSkill } from '../core/cards/skills/bleed-stack-scaling';
import { LowHealthTargetBonusSkill } from '../core/cards/skills/low-health-target-bonus';
import { BleedEmpowermentSkill } from '../core/cards/skills/bleed-empowerment';
import { PoisonedEnemyAgilitySkill } from '../core/cards/skills/poisoned-enemy-agility';
import { buildTriggeredDebuff } from './attack-effect-factory';
import { AttackerInsightSkill } from '../core/cards/skills/attacker-insight';
import { AuraSkill } from '../core/cards/skills/aura';
import { InnateVulnerabilitySkill } from '../core/cards/skills/innate-vulnerability';
import { DamageTypeAgilitySkill } from '../core/cards/skills/damage-type-agility';
import { StatusImmunitySkill } from '../core/cards/skills/status-immunity';
import { asBadRequest } from './skill-wiring-factory';
import { OtherSkillOf } from './skill-kind-fields';

/** The passive of that kind, seen with the fields of its kind only. */
function findSkill<K extends SkillKind>(
  others: OtherSkillDto[],
  kind: K,
): OtherSkillOf<K> | undefined {
  return others.find((s): s is OtherSkillDto & { kind: K } => s.kind === kind);
}

export function buildSurviveSkill(
  others: OtherSkillDto[],
): SurviveSkill | undefined {
  const dto = findSkill(others, SkillKind.SURVIVE);
  return dto ? new SurviveSkill(dto.name) : undefined;
}

export function buildDodgeBonusDenialSkill(
  others: OtherSkillDto[],
): DodgeBonusDenialSkill | undefined {
  const dto = findSkill(others, SkillKind.DODGE_BONUS_DENIAL);
  return dto ? new DodgeBonusDenialSkill(dto.name) : undefined;
}

export function buildBleedStackScalingSkill(
  others: OtherSkillDto[],
): BleedStackScalingSkill | undefined {
  const dto = findSkill(others, SkillKind.BLEED_STACK_SCALING);
  return dto
    ? new BleedStackScalingSkill(dto.name, dto.rate, dto.maxRate)
    : undefined;
}

/**
 * The domain rejects an out-of-range rate. That is a malformed request, not
 * a server fault, so it surfaces as a 400 like the composite power check.
 */
export function buildDamageReduction(
  others: OtherSkillDto[],
  randomizer: Randomizer,
): DamageReductionSkill | undefined {
  const dto = findSkill(others, SkillKind.DAMAGE_REDUCTION);
  if (!dto) return undefined;

  try {
    return new DamageReductionSkill(
      dto.name,
      dto.rate,
      randomizer,
      dto.probability,
    );
  } catch (e) {
    throw new BadRequestException((e as Error).message);
  }
}

export function buildBleedEmpowerment(
  others: OtherSkillDto[],
  randomizer: Randomizer,
): BleedEmpowermentSkill | undefined {
  const dto = findSkill(others, SkillKind.BLEED_EMPOWERMENT);
  if (!dto) return undefined;

  const triggeredDebuff = buildTriggeredDebuff(dto.triggeredDebuff, randomizer);
  try {
    return new BleedEmpowermentSkill(
      dto.name,
      dto.requiresStance,
      dto.extraStacks,
      dto.rate,
      { duration: dto.duration, basis: dto.basis, triggeredDebuff },
    );
  } catch (e) {
    throw new BadRequestException((e as Error).message);
  }
}

export function buildLowHealthTargetBonus(
  others: OtherSkillDto[],
): LowHealthTargetBonusSkill | undefined {
  const dto = findSkill(others, SkillKind.LOW_HEALTH_TARGET_BONUS);
  if (!dto) return undefined;
  if (dto.activationCondition?.threshold === undefined) {
    throw new BadRequestException(
      `${dto.kind} requires activationCondition.threshold`,
    );
  }
  try {
    return new LowHealthTargetBonusSkill(
      dto.name,
      dto.rate,
      dto.activationCondition.threshold,
    );
  } catch (e) {
    throw new BadRequestException((e as Error).message);
  }
}

export function buildPoisonedEnemyAgility(
  others: OtherSkillDto[],
): PoisonedEnemyAgilitySkill | undefined {
  const dto = findSkill(others, SkillKind.POISONED_ENEMY_AGILITY);
  if (!dto) return undefined;

  try {
    return new PoisonedEnemyAgilitySkill(dto.name, dto.rate, dto.maxRate);
  } catch (e) {
    throw new BadRequestException((e as Error).message);
  }
}

export function buildAttackerInsight(
  others: OtherSkillDto[],
): AttackerInsightSkill | undefined {
  const dto = findSkill(others, SkillKind.ATTACKER_INSIGHT);
  if (!dto) return undefined;

  return asBadRequest(
    () => new AttackerInsightSkill(dto.name, dto.accuracyRate, dto.agilityRate),
  );
}

export function buildAura(others: OtherSkillDto[]): AuraSkill | undefined {
  const dto = findSkill(others, SkillKind.AURA);
  if (!dto) return undefined;

  return asBadRequest(
    () => new AuraSkill(dto.name, dto.healRate ?? 0, dto.statusDamageReduction),
  );
}

export function buildInnateVulnerability(
  others: OtherSkillDto[],
): InnateVulnerabilitySkill | undefined {
  const dto = findSkill(others, SkillKind.INNATE_VULNERABILITY);
  if (!dto) return undefined;

  return asBadRequest(
    () => new InnateVulnerabilitySkill(dto.name, dto.damageType, dto.rate),
  );
}

export function buildDamageTypeAgility(
  others: OtherSkillDto[],
): DamageTypeAgilitySkill | undefined {
  const dto = findSkill(others, SkillKind.DAMAGE_TYPE_AGILITY);
  if (!dto) return undefined;

  return asBadRequest(
    () => new DamageTypeAgilitySkill(dto.name, dto.damageType, dto.rate),
  );
}

export function buildStatusImmunity(
  others: OtherSkillDto[],
): StatusImmunitySkill | undefined {
  const dto = findSkill(others, SkillKind.STATUS_IMMUNITY);
  if (!dto) return undefined;

  return asBadRequest(() => new StatusImmunitySkill(dto.name, dto.statuses));
}
