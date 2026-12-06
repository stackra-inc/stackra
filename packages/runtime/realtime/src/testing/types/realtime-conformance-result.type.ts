/**
 * Stackra file contract:
 * Purpose: `RealtimeConformanceResult`, one case's outcome in `runRealtimeDriverConformance`: the case id and each rule the driver missed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** One case's outcome. */
export interface RealtimeConformanceResult {
  /** The case id (`realtime.delivers`). */
  readonly caseId: string;

  /** Each rule the driver missed, in words; empty when it passed. */
  readonly mismatches: readonly string[];
}
