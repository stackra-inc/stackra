/**
 * Stackra file contract:
 * Purpose: `ScheduleConformanceResult`, one case's outcome in `runScheduleConformance`: the case id and each rule the driver missed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** One case's outcome. */
export interface ScheduleConformanceResult {
  /** The case id (`schedule.add-list`). */
  readonly caseId: string;

  /** Each rule the driver missed, in words; empty when it passed. */
  readonly mismatches: readonly string[];
}
