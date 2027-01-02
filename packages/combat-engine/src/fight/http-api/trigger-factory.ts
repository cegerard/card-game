import { TriggerEvent } from '@card-game/shared-types';
import { TurnEnd } from '../core/trigger/turn-end';
import { NextAction } from '../core/trigger/next-action';
import { DeathTrigger } from '../core/trigger/death-trigger';
import { DynamicTrigger } from '../core/trigger/dynamic-trigger';
import { SurvivedTrigger } from '../core/trigger/survived';
import { DamageTakenTrigger } from '../core/trigger/damage-taken';
import { DodgeTrigger } from '../core/trigger/dodge';
import { EnemyBleedDeathTrigger } from '../core/trigger/enemy-bleed-death';
import { TurnStart } from '../core/trigger/turn-start';
import { FightStart } from '../core/trigger/fight-start';
import { PoisonedEnemyDeathTrigger } from '../core/trigger/poisoned-enemy-death';
import { EnemyAttackTrigger } from '../core/trigger/enemy-attack';
import { AfterAttackTrigger } from '../core/trigger/after-attack';
import { TransformedTrigger } from '../core/trigger/transformed';
import { EnemiesAnalysedTrigger } from '../core/trigger/enemies-analysed';
import { PoisonAppliedTrigger } from '../core/trigger/poison-applied';
import { EnemyTurnStartTrigger } from '../core/trigger/enemy-turn-start';
import { TransformationEndedTrigger } from '../core/trigger/transformation-ended';
import { AttackInterceptedTrigger } from '../core/trigger/attack-intercepted';
import { Trigger } from '../core/trigger/trigger';
import { AnyAllyDeathTrigger } from '../core/trigger/any-ally-death';
import { BuffedAllyKillTrigger } from '../core/trigger/buffed-ally-kill';
import { AllySkillUsedTrigger } from '../core/trigger/ally-skill-used';

const STRATEGY_MAP: Record<string, Trigger> = {
  [TriggerEvent.TURN_END]: new TurnEnd(),
  [TriggerEvent.NEXT_ACTION]: new NextAction(),
  [TriggerEvent.SURVIVED]: new SurvivedTrigger(),
  [TriggerEvent.ENEMY_BLEED_DEATH]: new EnemyBleedDeathTrigger(),
  [TriggerEvent.TURN_START]: new TurnStart(),
  [TriggerEvent.FIGHT_START]: new FightStart(),
  [TriggerEvent.POISONED_ENEMY_DEATH]: new PoisonedEnemyDeathTrigger(),
  [TriggerEvent.ENEMY_ATTACK]: new EnemyAttackTrigger(),
  [TriggerEvent.AFTER_ATTACK]: new AfterAttackTrigger(),
  [TriggerEvent.TRANSFORMED]: new TransformedTrigger(),
  [TriggerEvent.ENEMIES_ANALYSED]: new EnemiesAnalysedTrigger(),
  [TriggerEvent.ANY_ALLY_DEATH]: new AnyAllyDeathTrigger(),
  [TriggerEvent.BUFFED_ALLY_KILL]: new BuffedAllyKillTrigger(),
  [TriggerEvent.ALLY_SKILL_USED]: new AllySkillUsedTrigger(),
  [TriggerEvent.POISON_APPLIED]: new PoisonAppliedTrigger(),
  [TriggerEvent.ENEMY_TURN_START]: new EnemyTurnStartTrigger(),
  [TriggerEvent.TRANSFORMATION_ENDED]: new TransformationEndedTrigger(),
  [TriggerEvent.ATTACK_INTERCEPTED]: new AttackInterceptedTrigger(),
};

function buildDeathTrigger(
  event: TriggerEvent,
  targetCardId?: string,
): Trigger {
  if (!targetCardId) {
    throw new Error(`${event} trigger requires targetCardId`);
  }
  return new DeathTrigger(event as 'ally-death' | 'enemy-death', targetCardId);
}

function buildSimpleTrigger(
  event: TriggerEvent,
  targetCardId?: string,
): Trigger {
  if (event === TriggerEvent.ALLY_DEATH || event === TriggerEvent.ENEMY_DEATH) {
    return buildDeathTrigger(event, targetCardId);
  }
  if (event === TriggerEvent.DAMAGE_TAKEN || event === TriggerEvent.DODGE) {
    if (!targetCardId) {
      throw new Error(`${event} trigger requires targetCardId`);
    }
    return event === TriggerEvent.DODGE
      ? new DodgeTrigger(targetCardId)
      : new DamageTakenTrigger(targetCardId);
  }
  const trigger = STRATEGY_MAP[event];
  if (!trigger) {
    throw new Error(`Unknown trigger event: ${event}`);
  }
  return trigger;
}

export function buildTriggerStrategy(
  triggerEvent: TriggerEvent,
  targetCardId?: string,
  dormantConfig?: {
    activationEvent: TriggerEvent;
    activationTargetCardId: string;
    replacementEvent: TriggerEvent;
  },
): Trigger {
  if (triggerEvent === TriggerEvent.DORMANT) {
    if (!dormantConfig) {
      throw new Error(
        'Dormant trigger requires activationEvent, activationTargetCardId, and replacementEvent',
      );
    }
    const activationTrigger = buildSimpleTrigger(
      dormantConfig.activationEvent,
      dormantConfig.activationTargetCardId,
    );
    return new DynamicTrigger(activationTrigger, (cardId) =>
      buildSimpleTrigger(dormantConfig.replacementEvent, cardId),
    );
  }

  return buildSimpleTrigger(triggerEvent, targetCardId);
}
