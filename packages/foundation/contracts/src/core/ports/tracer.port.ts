/**
 * Stackra file contract:
 * Purpose: the Tracer port: runs a unit of work inside a named span, nested under the span that is current where it is
 *          called, so the action pipeline, workers, relays and clients emit one OpenTelemetry trace per request; it
 *          continues an inbound W3C trace (`continueTrace`, as a `server` span for a request or a `consumer` span
 *          linked to its producer for a delivered message, job or event), names the current span for an outbound call
 *          (`traceparent`) and for a log line or an error report (`current()`), and sends what it buffers before a
 *          unit of work ends (`flush()`).
 * Boundary: an abstract class that is its own token. The OTLP driver ships in @stackra/logger (`OtlpTracerDriver`, no
 *           vendor SDK, ADR 0147 decision 1); this package ships the no-op driver every host gets by default. A driver
 *           ends the span when `work` settles, marks it failed when `work` rejects, and passes the rejection on
 *           unchanged: tracing never changes what the work does. A malformed inbound `traceparent` starts a new trace.
 *           `current()` and `flush()` have defaults (the span ids in the `TelemetryContext`; nothing to send), so a
 *           driver written before them keeps compiling; a buffering driver overrides `flush()`. `continueTrace`'s
 *           third argument (`ContinueTraceOptions`) is optional, so a driver that ignores it still joins the trace.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decisions 1 and 3; amendments of 2026-12-09: one correlation id, and (b) trace context
 *                     across every async hop); ADR 0184 (decision 1: OpenTelemetry, OTLP everywhere); ADR 0294
 *                     (decisions 16 and 17); ADR 0263 (ports resolve by type).
 */
import { Port } from "#core/bases/port.base";
import { currentTelemetryContext } from "#core/functions/current-telemetry-context.function";
import type { ContinueTraceOptions } from "#core/types/continue-trace-options.type";
import type { TraceAttributes } from "#core/types/trace-attributes.type";
import type { TraceCarrier } from "#core/types/trace-carrier.type";
import type { TraceIds } from "#core/types/trace-ids.type";
import type { TraceSpan } from "#core/types/trace-span.type";

/**
 * Traces units of work.
 *
 * @example
 * return this.tracer.span("action orders.order.create@1", { action: key, actorType: actor.kind }, async (span) => {
 *   const output = await run();
 *   span.set({ outcome: "ok" });
 *   return output;
 * });
 */
export abstract class Tracer extends Port {
  /** Runs `work` in a span named `name` with `attributes`, and resolves or rejects as `work` does. */
  abstract span<T>(
    name: string,
    attributes: TraceAttributes,
    work: (span: TraceSpan) => Promise<T>,
  ): Promise<T>;

  /**
   * Runs `work` as one inbound call of the trace `carrier` names: the first span `work` opens is a child of the
   * carrier's `traceparent` (read when that span starts, so a guard may fill it first), and every span of the call
   * carries its `requestId`. With `options.kind` `consumer` (a delivered message, job or event,
   * `continueMessageTrace`) that first span is a consumer span and links the producer's span too.
   *
   * @example
   * await tracer.continueTrace({ traceparent, requestId }, () => tracer.span("process queue.default", {}, run), {
   *   kind: "consumer",
   * });
   */
  abstract continueTrace<T>(
    carrier: TraceCarrier,
    work: () => Promise<T>,
    options?: ContinueTraceOptions,
  ): Promise<T>;

  /** The W3C `traceparent` of the current span, for an outbound call's header; `undefined` outside every span. */
  abstract traceparent(): string | undefined;

  /**
   * The ids of the current span, for a log line or an error report to join the trace by; `undefined` outside every
   * span. The default reads the span ids a driver laid in the `TelemetryContext`.
   *
   * @example
   * const ids = tracer.current(); // { traceId: "4bf9…", spanId: "00f0…" }
   */
  current(): TraceIds | undefined {
    const { traceId, spanId } = currentTelemetryContext();
    return traceId === undefined || spanId === undefined ? undefined : { traceId, spanId };
  }

  /**
   * Sends every span the driver still buffers, and resolves once each send has finished or failed; never rejects. A
   * Worker calls it before its invocation ends. The default buffers nothing, so it resolves at once.
   */
  flush(): Promise<void> {
    return Promise.resolve();
  }
}
