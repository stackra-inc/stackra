/**
 * Stackra file contract:
 * Purpose: `TelemetryContext`, the ids of the unit of work running now, which every log line, error report and event
 *          of that work carries without its caller passing them: the request's correlation id, the current trace and
 *          span, the tenant and the actor.
 * Boundary: a type only. Ids, never values (ADR 0147 decision 3): no input, header value, name or address. Every field
 *           is optional, since a boot step or a test runs outside every request. Set with `withTelemetryContext`,
 *           read with `currentTelemetryContext`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: request-scope context is added automatically; decision 3; amendment of
 *                     2026-12-09: one correlation id); ADR 0184 (decision 6: no personal data); STA-3949.
 */

/** The ids of the running unit of work. */
export interface TelemetryContext {
  /**
   * The request's one correlation id (`x-request-id`; the envelope's `correlationId`, the pipeline's `callId`), or a
   * queue message's or a job's, carried over from the request that produced it.
   */
  readonly correlationId?: string;

  /** The W3C trace id of the current span, 32 lower-case hex. */
  readonly traceId?: string;

  /** The W3C span id of the current span, 16 lower-case hex. */
  readonly spanId?: string;

  /** The tenant's scope id the work runs in (`scp_…`); absent for platform work. */
  readonly scopeId?: string;

  /** The id of the actor the work runs as. */
  readonly actorId?: string;
}
