/**
 * Stackra file contract:
 * Purpose: `LockConformanceResult`, one case's outcome in `runLockConformance`: the case id and each rule the driver missed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** One case's outcome. */
export interface LockConformanceResult {
  /** The case id (`lock.exclusive`). */
  readonly caseId: string;

  /** Each rule the driver missed, in words; empty when it passed. */
  readonly mismatches: readonly string[];
}
