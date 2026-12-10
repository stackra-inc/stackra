/**
 * Stackra file contract:
 * Purpose: `continueMessageTrace(tracer, trace, consumption, work)`, how every consumer of the framework runs one
 *          delivered message, job or event: under the producer's correlation id (never a fresh one), inside
 *          `Tracer.continueTrace` with the producer's `traceparent` and `tracestate` and kind `consumer`, in one
 *          consumer span named `process <destination>` with the messaging attributes. The span is the child of the
 *          producer's span and links it, so the consumer's work joins the request that produced the message.
 * Boundary: never changes what `work` does or answers; a rejection passes through after the span records it. With no
 *           tracer bound, or a trace with no `traceparent`, the work still runs under the correlation id (a new trace
 *           starts where the trace is missing). Attributes are names and ids only (ADR 0147 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); ADR 0184
 *                     (decision 1); OpenTelemetry messaging semantic conventions; STA-3951.
 */
import { withTelemetryContext } from "#core/functions/with-telemetry-context.function";
import type { Tracer } from "#core/ports/tracer.port";
import type { MessageConsumption } from "#core/types/message-consumption.type";
import type { MessageTrace } from "#core/types/message-trace.type";
import type { TraceAttributes } from "#core/types/trace-attributes.type";

/**
 * Runs `work` as the consumer of one message.
 *
 * @example
 * const consumption = { destination: "queue.default", messageId: message.id };
 * await continueMessageTrace(tracer, messageTraceOf(message), consumption, () => worker.process(job));
 */
export function continueMessageTrace<T>(
  tracer: Tracer | undefined,
  trace: MessageTrace,
  consumption: MessageConsumption,
  work: () => Promise<T>,
): Promise<T> {
  const attributes: TraceAttributes = {
    "messaging.operation.type": "process",
    "messaging.destination.name": consumption.destination,
    ...(consumption.messageId === undefined
      ? {}
      : { "messaging.message.id": consumption.messageId }),
    ...(consumption.system === undefined ? {} : { "messaging.system": consumption.system }),
  };
  const run = (): Promise<T> =>
    tracer === undefined
      ? work()
      : tracer.continueTrace(
          {
            ...(trace.traceparent === undefined ? {} : { traceparent: trace.traceparent }),
            ...(trace.tracestate === undefined ? {} : { tracestate: trace.tracestate }),
            ...(trace.correlationId === undefined ? {} : { requestId: trace.correlationId }),
          },
          () => tracer.span(`process ${consumption.destination}`, attributes, () => work()),
          { kind: "consumer" },
        );
  return withTelemetryContext(
    { correlationId: trace.correlationId, tracestate: trace.tracestate },
    run,
  );
}
