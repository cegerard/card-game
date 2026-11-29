import type { HealingReport } from '@card-game/shared-types';
import { StepKind } from '@card-game/shared-types';
import { FightingCard } from '../cards/fighting-card';
import { Player } from '../player';

/** A heal `card` received from a lasting effect of `source`, as a `healing` step. */
export function healingTickStep(
  card: FightingCard,
  tick: { name: string; source: FightingCard; healed: number },
): HealingReport {
  return {
    kind: StepKind.Healing,
    name: tick.name,
    source: tick.source.identityInfo,
    heal: [
      {
        target: card.identityInfo,
        healed: tick.healed,
        remainingHealth: card.actualHealth,
      },
    ],
    energy: tick.source.actualEnergy,
  };
}

/** The heals of the start of its turn: its heals over time, then the auras of its neighbours. */
export function turnStartHealSteps(
  card: FightingCard,
  team: Player,
): HealingReport[] {
  const overTime = card
    .tickHealsOverTime()
    .map((tick) => healingTickStep(card, tick));
  const auras = team.aurasAround(card).flatMap(({ owner, aura }) => {
    const tick = aura.heal(owner, card);
    return tick ? [healingTickStep(card, tick)] : [];
  });

  return [...overTime, ...auras];
}
