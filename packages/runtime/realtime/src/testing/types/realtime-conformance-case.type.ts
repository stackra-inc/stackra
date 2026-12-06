/**
 * Stackra file contract:
 * Purpose: `RealtimeConformanceCase`, one runnable case of `runRealtimeDriverConformance`: its id and its run over a
 *          fresh subject with the suite's timing.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142; ADR 0542 (conformance plan).
 */
import type { RealtimeConformanceSubject } from "#testing/types/realtime-conformance-subject.type";
import type { RealtimeConformanceTiming } from "#testing/types/realtime-conformance-timing.type";

/** One runnable case. */
export interface RealtimeConformanceCase {
  /** The case id (`realtime.delivers`). */
  readonly id: string;

  /** Runs the case and answers each rule the driver missed. */
  readonly run: (
    subject: RealtimeConformanceSubject,
    timing: RealtimeConformanceTiming,
  ) => Promise<string[]>;
}
