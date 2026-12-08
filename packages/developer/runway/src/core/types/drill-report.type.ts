/**
 * Stackra file contract:
 * Purpose: `DrillReport`, a restore drill's result: whether it passed, when, and each database's comparison.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 12.
 */
/** One restore drill's result. */
export interface DrillReport {
  /** True when every restored database passed its checks. */
  readonly passed: boolean;
  /** ISO time the drill started. */
  readonly startedAt: string;
  /** ISO time the drill finished. */
  readonly finishedAt: string;
  /** The point in time the drill restored to, when one was named. */
  readonly restoredTo?: string;
  /** Each restored database with its result and an optional detail line. */
  readonly databases: readonly {
    readonly database: string;
    readonly passed: boolean;
    readonly detail?: string;
  }[];
}
