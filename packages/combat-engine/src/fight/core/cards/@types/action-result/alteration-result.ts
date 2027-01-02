import type { CardInfo } from '@card-game/shared-types';
import { Buff, Debuff } from '../alteration/alteration-detail';
import type { RemovedAlteration } from '../alteration/card-alterations';

export type AlterationResult<A> = {
  target: CardInfo;
  alteration: A;
  /** The weaker or equal alterations an exclusive one took the place of. */
  replaced?: RemovedAlteration[];
};

export type BuffResult = AlterationResult<Buff>;
export type DebuffResult = AlterationResult<Debuff>;
