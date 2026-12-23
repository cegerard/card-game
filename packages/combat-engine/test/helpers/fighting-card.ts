import { faker } from '@faker-js/faker/locale/en';
import type { BuffType } from '@card-game/shared-types';
import { DamageType, Element } from '@card-game/shared-types';

import { FightingCard } from '../../src/fight/core/cards/fighting-card';
import { SimpleAttack } from '../../src/fight/core/cards/skills/simple-attack';
import { SpecialAttack } from '../../src/fight/core/cards/skills/special-attack';
import { TargetedFromPosition } from '../../src/fight/core/targeting-card-strategies/targeted-from-position';
import { TargetingCardStrategy } from '../../src/fight/core/targeting-card-strategies/targeting-card-strategy';
import { TargetedAll } from '../../src/fight/core/targeting-card-strategies/targeted-all';
import { SimpleDodge } from '../../src/fight/core/cards/behaviors/simple-dodge';
import { Special } from '../../src/fight/core/cards/skills/special';
import { SpecialHealing } from '../../src/fight/core/cards/skills/special-healing';
import { AllOwnerCards } from '../../src/fight/core/targeting-card-strategies/all-owner-cards';
import { Launcher } from '../../src/fight/core/targeting-card-strategies/launcher';
import { AllAllies } from '../../src/fight/core/targeting-card-strategies/all-allies';
import { Healing } from '../../src/fight/core/cards/skills/healing';
import { AlterationSkill } from '../../src/fight/core/cards/skills/alteration-skill';
import { TurnEnd } from '../../src/fight/core/trigger/turn-end';
import { NextAction } from '../../src/fight/core/trigger/next-action';
import { DeathTrigger } from '../../src/fight/core/trigger/death-trigger';
import { SelfDeathTrigger } from '../../src/fight/core/trigger/self-death';
import { EnemyBleedDeathTrigger } from '../../src/fight/core/trigger/enemy-bleed-death';
import { EnemyKilledTrigger } from '../../src/fight/core/trigger/enemy-killed';
import { DynamicTrigger } from '../../src/fight/core/trigger/dynamic-trigger';
import { Trigger } from '../../src/fight/core/trigger/trigger';
import { createEffect } from './effect';
import { Skill } from '../../src/fight/core/cards/skills/skill';
import { TargetingOverrideSkill } from '../../src/fight/core/cards/skills/targeting-override';
import { Alteration } from '../../src/fight/core/cards/@types/alteration/alteration';
import { AlterationCondition } from '../../src/fight/core/cards/@types/alteration/alteration-condition';
import { DamageComposition } from '../../src/fight/core/cards/@types/damage/damage-composition';
import { ShieldApplication } from '../../src/fight/core/cards/@types/shield/shield-application';
import { Randomizer } from '../../src/fight/core/randomizer';
import { DodgeBonusDenialSkill } from '../../src/fight/core/cards/skills/dodge-bonus-denial';
import { BleedStackScalingSkill } from '../../src/fight/core/cards/skills/bleed-stack-scaling';
import { LowHealthTargetBonusSkill } from '../../src/fight/core/cards/skills/low-health-target-bonus';
import { SurviveSkill } from '../../src/fight/core/cards/skills/survive';
import { AuraSkill } from '../../src/fight/core/cards/skills/aura';
import { InnateVulnerabilitySkill } from '../../src/fight/core/cards/skills/innate-vulnerability';
import { DamageTypeAgilitySkill } from '../../src/fight/core/cards/skills/damage-type-agility';
import { StatusImmunitySkill } from '../../src/fight/core/cards/skills/status-immunity';
import { DamageReductionSkill } from '../../src/fight/core/cards/skills/damage-reduction';
import { BleedEmpowermentSkill } from '../../src/fight/core/cards/skills/bleed-empowerment';
import { PoisonedEnemyAgilitySkill } from '../../src/fight/core/cards/skills/poisoned-enemy-agility';
import { AttackerInsightSkill } from '../../src/fight/core/cards/skills/attacker-insight';
import { MathRandomizer } from '../../src/fight/tools/math-randomizer';

type effect = {
  type: string;
  rate: number;
  level?: 1 | 2 | 3;
  damageType?: DamageType;
  maxStacks?: number;
  stacks?: number;
  probability?: number;
};

type FightingCardParams = {
  id?: string;
  name?: string;
  attack?: number;
  defense?: number;
  health?: number;
  speed?: number;
  criticalChance?: number;
  agility?: number;
  accuracy?: number;
  regeneration?: number;
  resistance?: number;
  randomizer?: Randomizer;
  element?: Element;
  dodgeBonusDenial?: DodgeBonusDenialSkill;
  bleedStackScaling?: BleedStackScalingSkill;
  bleedEmpowerment?: BleedEmpowermentSkill;
  lowHealthTargetBonus?: LowHealthTargetBonusSkill;
  poisonedEnemyAgility?: PoisonedEnemyAgilitySkill;
  attackerInsight?: AttackerInsightSkill;
  survive?: SurviveSkill;
  aura?: AuraSkill;
  innateVulnerability?: InnateVulnerabilitySkill;
  statusImmunity?: StatusImmunitySkill;
  damageTypeAgility?: DamageTypeAgilitySkill;
  damageReduction?: DamageReductionSkill;
  extraSkills?: Skill[];
  skills?: {
    simpleAttack?: {
      name?: string;
      damages?: DamageComposition[];
      targetingStrategy?: string;
      effect?: effect;
    };
    special?: {
      name?: string;
      damages?: DamageComposition[];
      damageRate?: number;
      energy?: number;
      targetingStrategy?: string;
      kind?: string;
      effect?: effect;
      buffs?: {
        buffType: BuffType;
        buffRate: number;
        buffDuration: number;
        buffTargetingStrategy: string;
      }[];
      debuffs?: {
        debuffType: BuffType;
        debuffRate: number;
        debuffDuration: number;
        debuffTargetingStrategy: string;
      }[];
      shieldApplication?: {
        rate: number;
        duration: number;
        targetingStrategy?: string;
      };
    };
    others?: (
      | {
          effectRate: number;
          trigger: string;
          targetingStrategy: string;
          targetCardId?: string;
          activationEvent?: string;
          activationTargetCardId?: string;
          replacementEvent?: string;
          powerId?: string;
        }
      | {
          buffType: BuffType;
          buffRate: number;
          duration: number;
          trigger: string;
          targetingStrategy: string;
          targetCardId?: string;
          activationLimit?: number;
          endEvent?: string;
          terminationEvent?: string;
          activationCondition?: AlterationCondition;
          activationEvent?: string;
          activationTargetCardId?: string;
          replacementEvent?: string;
          powerId?: string;
        }
      | {
          debuffType: BuffType;
          debuffRate: number;
          duration: number;
          trigger: string;
          targetingStrategy: string;
          targetCardId?: string;
          activationCondition?: AlterationCondition;
          activationEvent?: string;
          activationTargetCardId?: string;
          replacementEvent?: string;
          powerId?: string;
        }
      | {
          kind: 'TARGETING_OVERRIDE';
          targetingStrategy: string;
          terminationEvent: string;
          trigger: string;
          targetCardId?: string;
          activationEvent?: string;
          activationTargetCardId?: string;
          replacementEvent?: string;
          powerId?: string;
        }
    )[];
  };
};

function createTargetingStrategy(strategy: string): TargetingCardStrategy {
  switch (strategy) {
    case 'position-based':
      return new TargetedFromPosition();
    case 'target-all':
      return new TargetedAll();
    case 'all-owner-cards':
      return new AllOwnerCards();
    case 'all-allies':
      return new AllAllies();
    case 'self':
      return new Launcher();
    default:
      throw new Error(`Unknown targeting strategy: ${strategy}`);
  }
}

function createTrigger(
  trigger: string,
  targetCardId?: string,
  dormantConfig?: {
    activationEvent: string;
    activationTargetCardId: string;
    replacementEvent: string;
  },
): Trigger {
  if (trigger === 'dormant') {
    if (!dormantConfig) {
      throw new Error('Dormant trigger requires dormantConfig');
    }
    const activationTrigger = createTrigger(
      dormantConfig.activationEvent,
      dormantConfig.activationTargetCardId,
    );
    return new DynamicTrigger(activationTrigger, (cardId: string) =>
      createTrigger(dormantConfig.replacementEvent, cardId),
    );
  }
  switch (trigger) {
    case 'turn-end':
      return new TurnEnd();
    case 'next-action':
      return new NextAction();
    case 'ally-death':
      if (!targetCardId) {
        throw new Error('Ally death trigger requires targetCardId');
      }
      return new DeathTrigger('ally-death', targetCardId);
    case 'enemy-death':
      if (!targetCardId) {
        throw new Error('Enemy death trigger requires targetCardId');
      }
      return new DeathTrigger('enemy-death', targetCardId);
    case 'self-death':
      if (!targetCardId) {
        throw new Error('Self death trigger requires targetCardId');
      }
      return new SelfDeathTrigger(targetCardId);
    case 'enemy-bleed-death':
      return new EnemyBleedDeathTrigger();
    case 'enemy-killed':
      return new EnemyKilledTrigger();
    default:
      throw new Error(`Unknown trigger: ${trigger}`);
  }
}

function createSimpleAttack(params: {
  name?: string;
  damages?: DamageComposition[];
  targetingStrategy?: string;
  effect?: effect;
}): SimpleAttack {
  const damages = params.damages ?? [
    new DamageComposition(
      DamageType.PHYSICAL,
      faker.number.float({ min: 1.0, max: 3.0 }),
    ),
  ];
  const targetingStrategy = params.targetingStrategy ?? 'position-based';
  const effects = params.effect ? [createEffect(params.effect)] : undefined;

  return new SimpleAttack(
    params.name ?? faker.word.noun(),
    damages,
    createTargetingStrategy(targetingStrategy),
    effects,
  );
}

function createSpecial(params: {
  name?: string;
  kind?: string;
  damages?: DamageComposition[];
  damageRate?: number;
  energy?: number;
  targetingStrategy?: string;
}): Special {
  switch (params.kind) {
    case 'specialHealing':
      return createSpecialHealing(params);
    default:
      return createSpecialAttack(params);
  }
}

function createSpecialAttack(params: {
  name?: string;
  damages?: DamageComposition[];
  energy?: number;
  targetingStrategy?: string;
  effect?: effect;
  buffs?: {
    buffType: BuffType;
    buffRate: number;
    buffDuration: number;
    buffTargetingStrategy: string;
  }[];
  debuffs?: {
    debuffType: BuffType;
    debuffRate: number;
    debuffDuration: number;
    debuffTargetingStrategy: string;
  }[];
  shieldApplication?: {
    rate: number;
    duration: number;
    targetingStrategy?: string;
  };
}): SpecialAttack {
  const damages = params.damages ?? [
    new DamageComposition(
      DamageType.PHYSICAL,
      faker.number.float({ min: 2.5, max: 8.0 }),
    ),
  ];
  const energy = params.energy ?? faker.number.int({ min: 30, max: 100 });
  const targetingStrategy = params.targetingStrategy ?? 'position-based';
  const effect = params.effect ? createEffect(params.effect) : undefined;

  const buffs = (params.buffs ?? []).map(
    (b) =>
      new Alteration(
        b.buffType,
        b.buffRate,
        b.buffDuration,
        createTargetingStrategy(b.buffTargetingStrategy),
      ),
  );
  const debuffs = (params.debuffs ?? []).map(
    (d) =>
      new Alteration(
        d.debuffType,
        d.debuffRate,
        d.debuffDuration,
        createTargetingStrategy(d.debuffTargetingStrategy),
        undefined,
        undefined,
        undefined,
        'debuff',
      ),
  );
  const alterations = [...buffs, ...debuffs];

  const shieldApplication = params.shieldApplication
    ? new ShieldApplication(
        params.shieldApplication.rate,
        params.shieldApplication.duration,
        createTargetingStrategy(
          params.shieldApplication.targetingStrategy ?? 'self',
        ),
      )
    : undefined;

  return new SpecialAttack(
    params.name ?? faker.word.noun(),
    damages,
    energy,
    createTargetingStrategy(targetingStrategy),
    effect,
    alterations.length > 0 ? alterations : undefined,
    shieldApplication,
  );
}

function createSpecialHealing(params: {
  name?: string;
  damageRate?: number;
  energy?: number;
  targetingStrategy?: string;
}): SpecialHealing {
  const rate = params.damageRate ?? faker.number.int({ min: 2.5, max: 8.0 });
  const energy = params.energy ?? faker.number.int({ min: 30, max: 100 });
  const targetingStrategy = params.targetingStrategy ?? 'position-based';

  return new SpecialHealing(
    params.name ?? faker.word.noun(),
    rate,
    energy,
    createTargetingStrategy(targetingStrategy),
  );
}

function dormantConfig(skill: {
  activationEvent?: string;
  activationTargetCardId?: string;
  replacementEvent?: string;
}) {
  if (
    skill.activationEvent &&
    skill.activationTargetCardId &&
    skill.replacementEvent
  ) {
    return {
      activationEvent: skill.activationEvent,
      activationTargetCardId: skill.activationTargetCardId,
      replacementEvent: skill.replacementEvent,
    };
  }
  return undefined;
}

function createsSkills(
  params: (
    | {
        effectRate: number;
        trigger: string;
        targetingStrategy: string;
        targetCardId?: string;
        activationEvent?: string;
        activationTargetCardId?: string;
        replacementEvent?: string;
        powerId?: string;
      }
    | {
        buffType: BuffType;
        buffRate: number;
        duration: number;
        trigger: string;
        targetingStrategy: string;
        targetCardId?: string;
        activationLimit?: number;
        endEvent?: string;
        terminationEvent?: string;
        activationCondition?: AlterationCondition;
        activationEvent?: string;
        activationTargetCardId?: string;
        replacementEvent?: string;
        powerId?: string;
      }
    | {
        debuffType: BuffType;
        debuffRate: number;
        duration: number;
        trigger: string;
        targetingStrategy: string;
        targetCardId?: string;
        activationCondition?: AlterationCondition;
        activationEvent?: string;
        activationTargetCardId?: string;
        replacementEvent?: string;
        powerId?: string;
      }
    | {
        kind: 'TARGETING_OVERRIDE';
        targetingStrategy: string;
        terminationEvent: string;
        trigger: string;
        targetCardId?: string;
        activationEvent?: string;
        activationTargetCardId?: string;
        replacementEvent?: string;
        powerId?: string;
      }
  )[],
): Skill[] {
  return params.map((skill) => {
    const config = dormantConfig(skill);
    if ('effectRate' in skill) {
      return new Healing(
        faker.word.noun(),
        skill.effectRate,
        createTrigger(skill.trigger, skill.targetCardId, config),
        createTargetingStrategy(skill.targetingStrategy),
        skill.powerId,
      );
    } else if ('buffType' in skill) {
      return new AlterationSkill({
        name: faker.word.noun(),
        polarity: 'buff',
        attributeType: skill.buffType,
        rate: skill.buffRate,
        duration: skill.duration,
        trigger: createTrigger(skill.trigger, skill.targetCardId, config),
        targetingStrategy: createTargetingStrategy(skill.targetingStrategy),
        activationLimit: skill.activationLimit,
        endEvent: skill.endEvent,
        terminationEvent: skill.terminationEvent,
        activationCondition: skill.activationCondition,
        powerId: skill.powerId,
      });
    } else if ('debuffType' in skill) {
      return new AlterationSkill({
        name: faker.word.noun(),
        polarity: 'debuff',
        attributeType: skill.debuffType,
        rate: skill.debuffRate,
        duration: skill.duration,
        trigger: createTrigger(skill.trigger, skill.targetCardId, config),
        targetingStrategy: createTargetingStrategy(skill.targetingStrategy),
        activationCondition: skill.activationCondition,
        powerId: skill.powerId,
      });
    } else {
      return new TargetingOverrideSkill(
        faker.word.noun(),
        createTargetingStrategy(skill.targetingStrategy),
        skill.terminationEvent,
        createTrigger(skill.trigger, skill.targetCardId, config),
        skill.powerId,
      );
    }
  });
}

export function createFightingCard(
  params: FightingCardParams = {},
): FightingCard {
  const id = params.id ?? faker.string.uuid();
  const cardName = params.name ?? faker.animal.type();
  const damage = params.attack ?? faker.number.int({ min: 100, max: 800 });
  const defense = params.defense ?? faker.number.int({ min: 100, max: 500 });
  const health = params.health ?? faker.number.int({ min: 2000, max: 10000 });
  const speed = params.speed ?? faker.number.int({ min: 100, max: 500 });
  const agility = params.agility ?? faker.number.int({ min: 10, max: 50 });
  const accuracy = params.accuracy ?? faker.number.int({ min: 10, max: 50 });
  const criticalChance =
    params.criticalChance ?? faker.number.float({ max: 0.9 });
  const element = params.element ?? Element.PHYSICAL;

  let specialParams = {};

  if (
    params.skills?.special?.kind === 'specialAttack' ||
    params.skills?.special?.kind === 'specialHealing'
  ) {
    specialParams = params.skills.special;
  }

  return new FightingCard(
    id,
    cardName,
    {
      attack: damage,
      defense,
      health,
      speed,
      criticalChance,
      agility,
      accuracy,
      regeneration: params.regeneration,
      resistance: params.resistance,
    },
    {
      simpleAttack: createSimpleAttack({
        name: params.skills?.simpleAttack?.name,
        ...params.skills?.simpleAttack,
      }),
      special: createSpecial({
        name: params.skills?.special?.name,
        ...specialParams,
      }),
      others: [
        ...createsSkills(params.skills?.others ?? []),
        ...(params.extraSkills ?? []),
      ],
      dodgeBonusDenial: params.dodgeBonusDenial,
      bleedStackScaling: params.bleedStackScaling,
      bleedEmpowerment: params.bleedEmpowerment,
      lowHealthTargetBonus: params.lowHealthTargetBonus,
      poisonedEnemyAgility: params.poisonedEnemyAgility,
      attackerInsight: params.attackerInsight,
      survive: params.survive,
      aura: params.aura,
      innateVulnerability: params.innateVulnerability,
      statusImmunity: params.statusImmunity,
      damageTypeAgility: params.damageTypeAgility,
      damageReduction: params.damageReduction,
    },
    {
      dodge: new SimpleDodge(),
    },
    params.randomizer ?? new MathRandomizer(),
    element,
  );
}
