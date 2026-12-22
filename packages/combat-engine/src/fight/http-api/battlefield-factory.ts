import { BattlefieldDto } from './dto/fight-data.dto';
import { Randomizer } from '../core/randomizer';
import { buildEffect } from './attack-effect-factory';
import {
  Battlefield,
  BattlefieldAlteration,
} from '../core/cards/@types/battlefield/battlefield';
import {
  asBadRequest,
  requireBuffType,
  requireElement,
} from './skill-wiring-factory';

export function buildBattlefield(
  dto: BattlefieldDto | undefined,
  randomizer: Randomizer,
): Battlefield | undefined {
  if (!dto) return undefined;

  return asBadRequest(
    () =>
      new Battlefield({
        name: dto.name,
        duration: dto.duration,
        element:
          dto.element === undefined ? undefined : requireElement(dto.element),
        allies: dto.allies && {
          excludesCaster: dto.allies.excludesCaster,
          alterations: buildAlterations(dto.allies.alterations),
          hitEffects: dto.allies.hitEffects?.map((effect) =>
            buildEffect(effect, randomizer),
          ),
          criticalDamageRate: dto.allies.criticalDamageRate,
          healRate: dto.allies.healRate,
          damageSharing: dto.allies.damageSharing && {
            rate: dto.allies.damageSharing.rate,
            maxShareRate: dto.allies.damageSharing.maxShareRate,
          },
          decoys: dto.allies.decoys && {
            count: dto.allies.decoys.count,
            chance: dto.allies.decoys.chance,
          },
        },
        enemies: dto.enemies && {
          alterations: buildAlterations(dto.enemies.alterations),
          damage: dto.enemies.damage && {
            rate: dto.enemies.damage.rate,
            damageType: dto.enemies.damage.damageType,
          },
          energySurcharge: dto.enemies.energySurcharge,
        },
        revival: dto.revival && {
          rate: dto.revival.rate,
          withinTurns: dto.revival.withinTurns,
        },
        legacy: dto.legacy && {
          duration: dto.legacy.duration,
          empowerment: dto.legacy.empowerment && {
            name: dto.legacy.empowerment.name,
            rate: dto.legacy.empowerment.rate,
          },
          prolongsCasts: dto.legacy.prolongsCasts,
        },
      }),
  );
}

function buildAlterations(
  alterations: BattlefieldDto['allies']['alterations'] = [],
): BattlefieldAlteration[] {
  return alterations.map((a) => ({
    type: requireBuffType(a.type),
    rate: a.rate,
    polarity: a.polarity,
    perLivingAlly: a.perLivingAlly && { maxRate: a.perLivingAlly.maxRate },
  }));
}
