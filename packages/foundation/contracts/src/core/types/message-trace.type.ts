/**
 * Stackra file contract:
 * Purpose: `MessageTrace`, the trace context one async hop carries from its producer to its consumer: the W3C
 *          `traceparent` of the span that produced it, the vendor `tracestate` beside it and the producing request's
 *          one correlation id. Every envelope of the framework carries these three fields under these names: a
 *          `BrokerMessage`, a `QueuedJob` (whose correlation id is its `causedBy`), an `EventMeta` (and so the outbox
 *          row and the `EventEnvelope`), and a cron firing's pushed jobs.
 * Boundary: a type only, JSON-safe, and ids only (ADR 0147 decision 3): never a value, a header the caller chose, or a
 *           name. Every field is optional: a producer outside every span writes no `traceparent`, and a producer
 *           outside every request writes no correlation id. A producer writes it with `currentMessageTrace()`; a
 *           consumer reads it with `messageTraceOf(message)` and continues it with `continueMessageTrace`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); ADR 0184
 *                     (decision 1); W3C Trace Context; STA-3951.
 */

/** The trace context of one message, job or event. */
export interface MessageTrace {
  /** `00-<trace id>-<producer span id>-<flags>`: the span that produced the message. */
  readonly traceparent?: string;

  /** The vendor `tracestate` of the producing trace, passed on as it came. */
  readonly tracestate?: string;

  /** The producing request's correlation id (`x-request-id`), which the consumer runs under. */
  readonly correlationId?: string;
}
