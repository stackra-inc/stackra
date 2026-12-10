/**
 * Stackra file contract:
 * Purpose: `currentMessageTrace()`, the `MessageTrace` a producer writes onto the message, job or event it sends from
 *          where it runs: the `traceparent` of the current span (its trace id, span id and flags from the
 *          `TelemetryContext`), the trace's `tracestate`, and the running request's correlation id.
 * Boundary: pure read of the telemetry context; no tracer is needed, since the tracer lays its span ids there. Outside
 *           every span no `traceparent` is written (the noop tracer lays none); outside every request no correlation id.
 *           A span with no flags in the context is written as sampled (`01`), so a consumer never drops a trace its
 *           producer kept. Fields that are not well formed are left out.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); W3C Trace Context;
 *                     STA-3951.
 */
import { MESSAGE_TRACE_PATTERNS } from "#core/constants/message-trace-patterns.constant";
import { currentTelemetryContext } from "#core/functions/current-telemetry-context.function";
import type { MessageTrace } from "#core/types/message-trace.type";

/**
 * The trace context to stamp on a message produced here.
 *
 * @example
 * await broker.publish(topic, { id, body, ...currentMessageTrace() });
 */
export function currentMessageTrace(): MessageTrace {
  const { traceId, spanId, traceFlags, tracestate, correlationId } = currentTelemetryContext();
  const traceparent =
    traceId === undefined || spanId === undefined
      ? undefined
      : `00-${traceId}-${spanId}-${traceFlags ?? "01"}`;
  const trace: Record<string, string> = {};
  if (traceparent !== undefined && MESSAGE_TRACE_PATTERNS.traceparent.test(traceparent))
    trace["traceparent"] = traceparent;
  if (tracestate !== undefined && MESSAGE_TRACE_PATTERNS.tracestate.test(tracestate))
    trace["tracestate"] = tracestate;
  if (correlationId !== undefined && MESSAGE_TRACE_PATTERNS.correlationId.test(correlationId))
    trace["correlationId"] = correlationId;
  return Object.freeze(trace) as MessageTrace;
}
