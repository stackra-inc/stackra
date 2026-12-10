/**
 * Stackra file contract:
 * Purpose: `TelemetryContext`, the ids of the unit of work running now, which every log line, error report and event
 *          of that work carries without its caller passing them: the request's correlation id, the current trace and
 *          span (with its flags and `tracestate`, which a producer writes onto the message it sends), the tenant and
 *          the actor.
 * Boundary: a type only. Ids, never values (ADR 0147 decision 3): no input, header value, name or address. Every field
 *           is optional, since a boot step or a test runs outside every request. Set with `withTelemetryContext`,
 *           read with `currentTelemetryContext`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: request-scope context is added automatically; decision 3; amendments of
 *                     2026-12-09: one correlation id, and (b) trace context across every async hop); ADR 0184
 *                     (decision 6: no personal data); STA-3949; STA-3951.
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

  /**
   * The W3C trace flags of the current span, two lower-case hex (`01` sampled, `00` not), so a producer writes a
   * `traceparent` its consumer samples the same way (`currentMessageTrace`).
   */
  readonly traceFlags?: string;

  /** The vendor `tracestate` of the current trace, as the inbound call or message carried it. */
  readonly tracestate?: string;

  /** The tenant's scope id the work runs in (`scp_…`); absent for platform work. */
  readonly scopeId?: string;

  /** The id of the actor the work runs as. */
  readonly actorId?: string;
}
