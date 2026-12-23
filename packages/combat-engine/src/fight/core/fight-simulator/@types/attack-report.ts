import type {
  BuffReport,
  ConcealmentEndedReport,
  DamageReport,
  DebuffReport,
  ShieldAppliedReport,
  StanceEndedReport,
  StanceStartedReport,
  Step,
} from '@card-game/shared-types';
import { StepKind } from '@card-game/shared-types';

export type AttackReport = {
  kind: typeof StepKind.Attack | typeof StepKind.SpecialAttack;
  attack: DamageReport;
  /** Reported before the attack: what fired next to it and took no strike. */
  precedingSteps?: Step[];
  statusChanges: Step[];
  survivedSteps: Step[];
  /** Explosions the hits set off, right after the attack. */
  detonationSteps: Step[];
  /** Defenders the attack executed, with SURVIVE interceptions. */
  executionSteps?: Step[];
  /** Alterations left on the defenders it hit, then the energy it earned. */
  sideSteps?: Step[];
  /** A battlefield the attack laid, with what it brought. */
  battlefieldSteps?: Step[];
  /** Event-bound buffs and effects released by a skill this attack exhausted. */
  endEventSteps?: Step[];
  buffReport?: BuffReport;
  debuffReport?: DebuffReport;
  shieldAppliedReport?: ShieldAppliedReport;
  stanceStartedReport?: StanceStartedReport;
  stanceEndedReport?: StanceEndedReport;
  concealmentEndedReports: ConcealmentEndedReport[];
};
