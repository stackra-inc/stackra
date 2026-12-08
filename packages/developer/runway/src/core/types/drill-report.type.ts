/**
 * Stackra file contract:
 * Purpose: `DrillReport`, a restore drill's result: whether it passed, when, and each database's comparison.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 12.
 */
/** One restore drill's result. */
export interface DrillReport {
  readonly passed: boolean;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly restoredTo?: string;
  readonly databases: readonly {
    readonly database: string;
    readonly passed: boolean;
    readonly detail?: string;
  }[];
}
