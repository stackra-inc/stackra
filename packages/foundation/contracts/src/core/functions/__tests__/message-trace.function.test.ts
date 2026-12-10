/**
 * Stackra file contract:
 * Purpose: the contract tests of the message trace (STA-3951): a producer's `currentMessageTrace` written onto every
 *          envelope shape of the framework (a broker message, a Workers payload, a queued job, an event envelope, a
 *          broker message around an envelope) is read back whole by the consumer's `messageTraceOf`; a malformed field
 *          is dropped; `continueMessageTrace` runs the work as a `consumer` continuation of the producer's trace under
 *          its correlation id, in a `process <destination>` span; `runCronFiring` runs a firing under a fresh `run_` id
 *          in its root span.
 * Boundary: test only; a recording tracer stands in for the OTLP driver (whose kind and link are pinned in
 *           @stackra/logger's tests).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09 (b): trace context across every async
 *                     hop); STA-3951.
 */
import { describe, expect, it } from "@stackra/testing";

import { continueMessageTrace } from "#core/functions/continue-message-trace.function";
import { currentMessageTrace } from "#core/functions/current-message-trace.function";
import { currentTelemetryContext } from "#core/functions/current-telemetry-context.function";
import { messageTraceOf } from "#core/functions/message-trace-of.function";
import { runCronFiring } from "#core/functions/run-cron-firing.function";
import { withTelemetryContext } from "#core/functions/with-telemetry-context.function";
import { Tracer } from "#core/ports/tracer.port";
import type { ContinueTraceOptions } from "#core/types/continue-trace-options.type";
import type { TraceAttributes } from "#core/types/trace-attributes.type";
import type { TraceCarrier } from "#core/types/trace-carrier.type";
import type { TraceSpan } from "#core/types/trace-span.type";

const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
const SPAN_ID = "00f067aa0ba902b7";
const TRACEPARENT = `00-${TRACE_ID}-${SPAN_ID}-01`;

/** Records what the consumer helpers ask of a tracer. */
class RecordingTracer extends Tracer {
  readonly continued: { carrier: TraceCarrier; options?: ContinueTraceOptions }[] = [];

  readonly spans: { name: string; attributes: TraceAttributes; correlationId?: string }[] = [];

  async span<T>(
    name: string,
    attributes: TraceAttributes,
    work: (span: TraceSpan) => Promise<T>,
  ): Promise<T> {
    const { correlationId } = currentTelemetryContext();
    this.spans.push({
      name,
      attributes,
      ...(correlationId === undefined ? {} : { correlationId }),
    });
    return work({ set: () => undefined, fail: () => undefined });
  }

  async continueTrace<T>(
    carrier: TraceCarrier,
    work: () => Promise<T>,
    options?: ContinueTraceOptions,
  ): Promise<T> {
    this.continued.push({ carrier, ...(options === undefined ? {} : { options }) });
    return work();
  }

  traceparent(): string | undefined {
    return undefined;
  }
}

/** The trace a producer running inside a request's span writes. */
function produced() {
  return withTelemetryContext(
    {
      correlationId: "req_order",
      traceId: TRACE_ID,
      spanId: SPAN_ID,
      traceFlags: "01",
      tracestate: "vendor=a1",
    },
    () => currentMessageTrace(),
  );
}

describe(currentMessageTrace, () => {
  it("writes the current span's traceparent, the tracestate and the correlation id", () => {
    expect(produced()).toEqual({
      traceparent: TRACEPARENT,
      tracestate: "vendor=a1",
      correlationId: "req_order",
    });
  });

  it("writes no traceparent outside every span, and nothing outside every request", () => {
    expect(withTelemetryContext({ correlationId: "req_x" }, () => currentMessageTrace())).toEqual({
      correlationId: "req_x",
    });
    expect(currentMessageTrace()).toEqual({});
  });

  it("keeps an unsampled span unsampled, and drops a malformed id", () => {
    expect(
      withTelemetryContext({ traceId: TRACE_ID, spanId: SPAN_ID, traceFlags: "00" }, () =>
        currentMessageTrace(),
      ).traceparent,
    ).toBe(`00-${TRACE_ID}-${SPAN_ID}-00`);
    expect(
      withTelemetryContext({ traceId: "nope", spanId: SPAN_ID, correlationId: "bad id!" }, () =>
        currentMessageTrace(),
      ),
    ).toEqual({});
  });
});

describe(messageTraceOf, () => {
  it("round-trips the producer's trace through every envelope shape", () => {
    const trace = produced();
    const job = {
      id: "job_1",
      queue: "default",
      traceparent: trace.traceparent,
      tracestate: trace.tracestate,
      causedBy: trace.correlationId,
    };
    const envelope = { id: "evt_1", type: "orders.order.paid.v1", meta: { ...trace }, data: {} };
    const shapes: Record<string, unknown> = {
      "broker message": { id: "msg_1", body: { any: 1 }, ...trace },
      "queued job": job,
      "broker message around a job": { id: "job_1", body: job },
      "event envelope": envelope,
      "broker message around an envelope": { id: "evt_1", body: envelope },
    };
    for (const [shape, message] of Object.entries(shapes))
      expect(messageTraceOf(message), shape).toEqual(trace);
  });

  it("prefers the message's own fields and skips a malformed one", () => {
    expect(
      messageTraceOf({
        traceparent: "not-a-traceparent",
        correlationId: "req_top",
        body: { traceparent: TRACEPARENT, causedBy: "req_job" },
      }),
    ).toEqual({ traceparent: TRACEPARENT, correlationId: "req_top" });
  });

  it("answers an empty trace for anything else", () => {
    for (const value of [undefined, null, "text", 3, { id: "msg" }])
      expect(messageTraceOf(value)).toEqual({});
  });
});

describe(continueMessageTrace, () => {
  it("continues the producer's trace as a consumer, under its correlation id, in a process span", async () => {
    const tracer = new RecordingTracer();
    const seen = await continueMessageTrace(
      tracer,
      produced(),
      { destination: "queue.default", messageId: "msg_1", system: "encore_pubsub" },
      async () => currentTelemetryContext().correlationId,
    );
    expect(seen).toBe("req_order");
    expect(tracer.continued).toEqual([
      {
        carrier: { traceparent: TRACEPARENT, tracestate: "vendor=a1", requestId: "req_order" },
        options: { kind: "consumer" },
      },
    ]);
    expect(tracer.spans).toEqual([
      {
        name: "process queue.default",
        attributes: {
          "messaging.operation.type": "process",
          "messaging.destination.name": "queue.default",
          "messaging.message.id": "msg_1",
          "messaging.system": "encore_pubsub",
        },
        correlationId: "req_order",
      },
    ]);
  });

  it("runs the work under the correlation id with no tracer, and passes a rejection through", async () => {
    await expect(
      continueMessageTrace(undefined, { correlationId: "req_9" }, { destination: "q" }, async () =>
        currentTelemetryContext(),
      ),
    ).resolves.toEqual({ correlationId: "req_9" });
    const boom = new Error("boom");
    await expect(
      continueMessageTrace(new RecordingTracer(), {}, { destination: "q" }, () =>
        Promise.reject(boom),
      ),
    ).rejects.toBe(boom);
  });
});

describe(runCronFiring, () => {
  it("runs a firing under a fresh run id in its root span, which its pushed jobs carry on", async () => {
    const tracer = new RecordingTracer();
    const trace = await runCronFiring(tracer, "billing-close", async () => currentMessageTrace());
    expect(trace.correlationId).toMatch(/^run_[0-9a-z]{26}$/);
    expect(tracer.spans).toEqual([
      {
        name: "cron billing-close",
        attributes: { cron: "billing-close", runId: trace.correlationId },
        correlationId: trace.correlationId,
      },
    ]);
  });

  it("keeps a run id the host minted, and runs with no tracer", async () => {
    await expect(
      runCronFiring(
        undefined,
        "tick",
        async () => currentTelemetryContext().correlationId,
        "run_given",
      ),
    ).resolves.toBe("run_given");
  });
});
