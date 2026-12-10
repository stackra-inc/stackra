/**
 * Stackra file contract:
 * Purpose: `messageTraceOf(message)`, the `MessageTrace` a delivered message carries, read structurally from every
 *          envelope shape of the framework: the fields at the top (a `BrokerMessage`, a Workers queue payload, a
 *          `QueuedJob`), else in its `meta` (an `EventEnvelope`), else in its `body` (a broker message around a job),
 *          else in its `body.meta` (a broker message around an envelope). A job's correlation id is its `causedBy`.
 * Boundary: pure; never throws. Each field is taken from the first place that holds a well-formed one
 *           (`MESSAGE_TRACE_PATTERNS`), so a malformed field is skipped and nothing a sender wrote reaches a span or a
 *           log line as it came. An unknown shape answers an empty trace: the consumer starts a new trace.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); W3C Trace Context;
 *                     STA-3951.
 */
import { MESSAGE_TRACE_PATTERNS } from "#core/constants/message-trace-patterns.constant";
import type { MessageTrace } from "#core/types/message-trace.type";

/** The record at `key` of `value`, when it is one. */
function recordAt(value: unknown, key: string): Record<string, unknown> | undefined {
  const field = (value as Record<string, unknown> | null | undefined)?.[key];
  return typeof field === "object" && field !== null
    ? (field as Record<string, unknown>)
    : undefined;
}

/** The first of `names` in the first of `places` that holds a string matching `pattern`. */
function first(
  places: readonly (Record<string, unknown> | undefined)[],
  names: readonly string[],
  pattern: RegExp,
): string | undefined {
  for (const place of places)
    for (const name of names) {
      const value = place?.[name];
      if (typeof value === "string" && pattern.test(value)) return value;
    }
  return undefined;
}

/**
 * The trace context of a delivered `message`.
 *
 * @example
 * messageTraceOf({ id: "msg_1", body: job, traceparent: "00-4bf9…-00f0…-01" }); // { traceparent, correlationId }
 */
export function messageTraceOf(message: unknown): MessageTrace {
  if (typeof message !== "object" || message === null) return Object.freeze({});
  const top = message as Record<string, unknown>;
  const body = recordAt(top, "body");
  const places = [top, recordAt(top, "meta"), body, recordAt(body, "meta")];
  const traceparent = first(places, ["traceparent"], MESSAGE_TRACE_PATTERNS.traceparent);
  const tracestate = first(places, ["tracestate"], MESSAGE_TRACE_PATTERNS.tracestate);
  const correlationId = first(
    places,
    ["correlationId", "causedBy"],
    MESSAGE_TRACE_PATTERNS.correlationId,
  );
  return Object.freeze({
    ...(traceparent === undefined ? {} : { traceparent }),
    ...(tracestate === undefined ? {} : { tracestate }),
    ...(correlationId === undefined ? {} : { correlationId }),
  });
}
