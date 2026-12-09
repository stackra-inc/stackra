/**
 * Stackra file contract:
 * Purpose: `TraceIds`, the W3C ids of the span that is current where `Tracer.current()` is called: what a log line and
 *          an error report join their trace by.
 * Boundary: a type only; ids, never values.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0184 (decision 1); W3C Trace Context.
 */

/** The ids of the current span. */
export interface TraceIds {
  /** The trace id, 32 lower-case hex. */
  readonly traceId: string;

  /** The span id, 16 lower-case hex. */
  readonly spanId: string;
}
