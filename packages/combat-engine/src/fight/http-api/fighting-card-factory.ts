import { BadRequestException } from '@nestjs/common';
import { Element, SkillKind, SpecialKind } from '@card-game/shared-types';
import { FightingCardDto } from './dto/fight-data.dto';
import { requireElement } from './skill-wiring-factory';
import { FightingCard } from '../core/cards/fighting-card';
import { buildDodgeStrategy } from './dodge-strategy-factory';
import { Randomizer } from '../core/randomizer';
import { Skill } from '../core/cards/skills/skill';
import { validatePowerIdConsistency } from '../core/cards/skills/power-id-consistency';
import { buildSpecial } from './special-factory';
import { buildAttackSkill } from './attack-skill-factory';
import { createOtherSkill } from './other-skill-factory';
import { rejectMisplacedFields } from './skill-kind-fields';
import {
  buildBleedEmpowerment,
  buildBleedStackScalingSkill,
  buildDamageReduction,
  buildDodgeBonusDenialSkill,
  buildLowHealthTargetBonus,
  buildPoisonedEnemyAgility,
  buildAttackerInsight,
  buildAura,
  buildInnateVulnerability,
  buildStatusImmunity,
  buildDamageTypeAgility,
  buildSurviveSkill,
} from './card-bound-skill-factory';

const CARD_BOUND_SKILL_KINDS: readonly SkillKind[] = [
  SkillKind.SURVIVE,
  SkillKind.DAMAGE_REDUCTION,
  SkillKind.DODGE_BONUS_DENIAL,
  SkillKind.BLEED_STACK_SCALING,
  SkillKind.BLEED_EMPOWERMENT,
  SkillKind.LOW_HEALTH_TARGET_BONUS,
  SkillKind.POISONED_ENEMY_AGILITY,
  SkillKind.ATTACKER_INSIGHT,
  SkillKind.AURA,
  SkillKind.INNATE_VULNERABILITY,
  SkillKind.STATUS_IMMUNITY,
  SkillKind.DAMAGE_TYPE_AGILITY,
];

export function buildFightingCard(
  cardData: FightingCardDto,
  randomizer: Randomizer,
): FightingCard {
  if (
    cardData.skills.others.some((s) => s.kind === SkillKind.SPECIAL_ECHO) &&
    cardData.skills.special.kind !== SpecialKind.ATTACK
  ) {
    throw new BadRequestException(
      'SPECIAL_ECHO can only echo an ATTACK special',
    );
  }
  const special = buildSpecial(cardData.skills.special, randomizer);
  const attackSkill = buildAttackSkill(cardData.skills, randomizer);

  const { others } = cardData.skills;
  const surviveSkill = buildSurviveSkill(others);
  const damageReduction = buildDamageReduction(others, randomizer);
  const dodgeBonusDenial = buildDodgeBonusDenialSkill(others);
  const bleedStackScaling = buildBleedStackScalingSkill(others);
  rejectMisplacedFields(others);
  const bleedEmpowerment = buildBleedEmpowerment(others, randomizer);
  const lowHealthTargetBonus = buildLowHealthTargetBonus(others);
  const poisonedEnemyAgility = buildPoisonedEnemyAgility(others);
  const attackerInsight = buildAttackerInsight(others);
  const aura = buildAura(others);
  const innateVulnerability = buildInnateVulnerability(others);
  const statusImmunity = buildStatusImmunity(others);
  const damageTypeAgility = buildDamageTypeAgility(others);

  // The CARD_BOUND_SKILL_KINDS carry no trigger and no
  // targeting: they live on the card itself and are consulted when a hit is
  // resolved, so they are pulled out before the regular skill loop.
  const triggeredOthers = others.filter(
    (s) => !CARD_BOUND_SKILL_KINDS.includes(s.kind),
  );

  try {
    validatePowerIdConsistency(
      triggeredOthers
        .filter((s) => s.event !== undefined)
        .map((s) => ({
          powerId: s.powerId,
          event: s.event as string,
          terminationEvent: s.terminationEvent,
        })),
    );
  } catch (e) {
    throw new BadRequestException((e as Error).message);
  }

  const otherSkills: Skill[] = triggeredOthers.map((skill) =>
    createOtherSkill(skill, cardData.id, randomizer),
  );

  return new FightingCard(
    cardData.id,
    cardData.name,
    cardData,
    {
      special,
      simpleAttack: attackSkill,
      others: otherSkills,
      survive: surviveSkill,
      damageReduction,
      dodgeBonusDenial,
      bleedStackScaling,
      bleedEmpowerment,
      lowHealthTargetBonus,
      poisonedEnemyAgility,
      attackerInsight,
      aura,
      innateVulnerability,
      statusImmunity,
      damageTypeAgility,
    },
    {
      dodge: buildDodgeStrategy(cardData.behaviors.dodge, randomizer),
    },
    randomizer,
    cardData.element === undefined
      ? Element.PHYSICAL
      : requireElement(cardData.element),
  );
}
