import type { BuffType } from '@card-game/shared-types';
import { FightingCard } from '../../fighting-card';
import { AttackResult } from '../action-result/attack-result';
import {
  AlterationResult,
  BuffResult,
  DebuffResult,
} from '../action-result/alteration-result';
import { AlterationDetail } from '../alteration/alteration-detail';
import { Randomizer } from '../../../randomizer';
import { failsChance } from './attack-effect';

export type HitAlterationSpec = {
  polarity: 'buff' | 'debuff';
  type: BuffType;
  rate: number;
  duration: number;
  terminationEvent?: string;
  /** Chance to land, rolled once per defender; always lands without it. */
  probability?: number;
  /** See `AlterationDetail.exclusiveId`. */
  exclusiveId?: string;
};

/**
 * Alterations an attack leaves on every defender it hit: a dodged hit or a
 * killed defender gets none, and a defender hit several times gets each
 * alteration once. Debuffs go through `applyDebuff()`, so resistance applies,
 * after the `probability` roll and the `exclusiveId` check.
 */
export class HitAlterations {
  constructor(
    private readonly specs: HitAlterationSpec[],
    private readonly randomizer: Randomizer,
  ) {
    specs.forEach(({ probability }) => {
      if (probability !== undefined && !(probability >= 0 && probability <= 1))
        throw new Error(
          `HitAlterations probability must be within [0, 1], got ${probability}`,
        );
    });
  }

  public apply(results: AttackResult[]): {
    buffs: BuffResult[];
    debuffs: DebuffResult[];
  } {
    const defenders = new Set(
      results
        .filter((r) => !r.dodge && !r.defender.isDead())
        .map((r) => r.defender),
    );

    const buffs: BuffResult[] = [];
    const debuffs: DebuffResult[] = [];
    defenders.forEach((defender) =>
      this.specs
        .filter((spec) => !failsChance(this.randomizer, spec.probability))
        .forEach((spec) => {
          if (spec.polarity === 'buff') {
            this.lay(buffs, defender, spec, () =>
              defender.applyBuff(...applicationOf(spec)),
            );
          } else {
            this.lay(debuffs, defender, spec, () =>
              defender.applyDebuff(...applicationOf(spec)),
            );
          }
        }),
    );

    return { buffs, debuffs };
  }

  // A refused application (stronger one running, resistance) reports nothing.
  private lay<A extends AlterationDetail>(
    results: AlterationResult<A>[],
    defender: FightingCard,
    { polarity, type, exclusiveId }: HitAlterationSpec,
    application: () => A | undefined,
  ): void {
    const target = defender.identityInfo;
    if (exclusiveId === undefined) {
      const alteration = application();
      if (alteration) results.push({ target, alteration });
      return;
    }

    const running = defender.exclusiveAlterations(polarity, type, exclusiveId);
    const alteration = application();
    if (alteration === undefined) return;

    // A tier this same attack laid was never reported: the new one takes its
    // place in the results, with what it had itself replaced.
    const outdone = results.findIndex(
      (r) =>
        r.target.id === target.id &&
        r.alteration.type === type &&
        r.alteration.exclusiveId === exclusiveId,
    );
    const [former] = outdone < 0 ? [] : results.splice(outdone, 1);
    results.push({
      target,
      alteration,
      replaced: former ? former.replaced : running,
    });
  }
}

function applicationOf(
  spec: HitAlterationSpec,
): Parameters<FightingCard['applyDebuff']> {
  return [
    spec.type,
    spec.rate,
    spec.duration,
    spec.terminationEvent,
    undefined,
    undefined,
    { exclusiveId: spec.exclusiveId },
  ];
}
