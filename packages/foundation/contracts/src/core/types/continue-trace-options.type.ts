/**
 * Stackra file contract:
 * Purpose: `ContinueTraceOptions`, the optional third argument of `Tracer.continueTrace`: the span kind of the first
 *          span the continued call opens. `server` (the default) for an inbound request; `consumer` for a delivered
 *          message, job or event, whose first span then also carries a link to the producer's span.
 * Boundary: a type only. A driver that predates it ignores it, so the call still joins the trace (as a `server`
 *           span); the OTLP driver writes the kind and the link (OTLP `SpanKind` 2 or 5, `links`).
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); ADR 0184
 *                     (decision 1); OpenTelemetry messaging semantic conventions (a consumer span links its producer).
 */

/** How a continued trace's first span is opened. */
export interface ContinueTraceOptions {
  /** `server` for an inbound request (the default); `consumer` for a delivered message, linked to its producer. */
  readonly kind?: "server" | "consumer";
}
