import { CardState } from './card-state';

/** What the two poisons, by levels and by stacks, have in common. */
export interface Poison extends CardState {
  type: 'poison';

  /**
   * Brings the poison to its highest level and restarts it for the turns of
   * that level. A level poison then deals `damage` per tick at least; a
   * stacked one keeps its own.
   */
  peak(damage: number): void;
}
