/**
 * Stackra file contract:
 * Purpose: `ErrorReportContext`, what a caller may hand `ErrorReporter#report` beside the error: the correlation id
 *          the failed call's answer carried, so the report and the client's envelope name the same call, and the
 *          trace, span and tenant the failure happened in. A driver fills every field the caller left out from the
 *          `TelemetryContext` of the work that reported, so the report, the envelope, the log lines, the span and the
 *          outbox rows of one request share one id.
 * Boundary: a type only. It carries ids, never request context, input, a header value or a person (ADR 0184); a driver
 *           may drop it.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (decision 1: the envelope's `correlationId`); ADR 0184 (decision 6); ADR 0232
 *                     (decision 8); ADR 0147 (amendment of 2026-12-09: one correlation id); STA-3949.
 */

/** The ids a report carries beside the error. */
export interface ErrorReportContext {
  /** The `correlationId` of the envelope the failed call answered with (ADR 0140), when it answered one. */
  readonly correlationId?: string;

  /** The W3C trace id of the span the failure happened in. */
  readonly traceId?: string;

  /** The W3C span id of the span the failure happened in. */
  readonly spanId?: string;

  /** The tenant's scope id the failed work ran in. */
  readonly scopeId?: string;
}
