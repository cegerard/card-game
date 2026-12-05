import { FightingCard } from '../../fighting-card';

/** A heal of `rate` of the bearer max health at the start of each of its next `duration` turns. */
export type HealOverTime = {
  name: string;
  source: FightingCard;
  rate: number;
  duration: number;
  /** A fatal blow taken while it runs leaves the bearer at that share of max health, once per fight. */
  survivalRate?: number;
};

export type HealOverTimeTick = {
  name: string;
  source: FightingCard;
  healed: number;
};

/** The heals over time one card carries, one per name. */
export class HealsOverTime {
  private heals: { heal: HealOverTime; remainingTurns: number }[] = [];
  // Kept through a revival: a heal saves its bearer once per fight
  private readonly spentSurvivals = new Set<string>();

  /** Laying one again under the same name replaces it. */
  public receive(heal: HealOverTime): void {
    if (
      heal.rate <= 0 ||
      !Number.isInteger(heal.duration) ||
      heal.duration < 1
    ) {
      throw new Error(
        'A heal over time needs a rate above 0 and a duration of 1 turn at least',
      );
    }
    const { survivalRate } = heal;
    if (
      survivalRate !== undefined &&
      !(survivalRate > 0 && survivalRate <= 1)
    ) {
      throw new Error(
        `A heal over time survival needs a share of max health in ]0, 1], got ${survivalRate}`,
      );
    }
    this.heals = [
      ...this.heals.filter((h) => h.heal.name !== heal.name),
      { heal, remainingTurns: heal.duration },
    ];
  }

  /**
   * One turn of every heal: `heals` restores the health and returns what it
   * gave. Each heal loses a turn, healing or not, and runs out at zero.
   */
  public tick(heals: (heal: HealOverTime) => number): HealOverTimeTick[] {
    const ticks = this.heals
      .map(({ heal }) => ({
        name: heal.name,
        source: heal.source,
        healed: heals(heal),
      }))
      .filter((tick) => tick.healed > 0);
    this.heals = this.heals
      .map((h) => ({ ...h, remainingTurns: h.remainingTurns - 1 }))
      .filter((h) => h.remainingTurns > 0);

    return ticks;
  }

  /** The first running heal that may still save its bearer and `accepts`, spent by the call. */
  public consumeSurvival(
    accepts: (heal: HealOverTime) => boolean,
  ): HealOverTime | undefined {
    const saving = this.heals
      .map(({ heal }) => heal)
      .find(
        (heal) =>
          heal.survivalRate !== undefined &&
          !this.spentSurvivals.has(heal.name) &&
          accepts(heal),
      );
    if (saving) {
      this.spentSurvivals.add(saving.name);
    }

    return saving;
  }

  /** Makes the heals `source` laid last `turns` more. */
  public extendFrom(source: FightingCard, turns: number): void {
    this.heals
      .filter(({ heal }) => heal.source === source)
      .forEach((h) => (h.remainingTurns += turns));
  }

  public clear(): void {
    this.heals = [];
  }
}
