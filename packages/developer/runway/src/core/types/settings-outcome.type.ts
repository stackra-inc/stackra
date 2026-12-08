/**
 * Stackra file contract:
 * Purpose: `SettingsOutcome`, what `DatabaseCluster.applySettings` did: the parameters applied and the ones that wait
 *          for
 *          a restart.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** The answer of a settings change. */
export interface SettingsOutcome {
  /** The parameters that took effect now. */
  readonly applied: readonly string[];
  /** The parameters that take effect at the next scheduled restart. */
  readonly pendingRestart: readonly string[];
}
