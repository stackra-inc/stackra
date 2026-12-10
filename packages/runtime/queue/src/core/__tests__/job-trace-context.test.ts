/**
 * Stackra file contract:
 * Purpose: the contract test of the job envelopes' trace context (STA-3951): a job pushed inside a span carries the
 *          span's `traceparent`, the trace's `tracestate` and the request's correlation id (`causedBy`); a caller's own
 *          cause and trace win; the broker message a driver publishes for it carries the same three fields at the top
 *          (`jobMessageTrace`), and the consumer's `messageTraceOf` reads them back whole from the message, from the
 *          job body and from the stored job, so every consumer continues the producer's trace.
 * Boundary: test only; the memory queue and broker drivers and a fixed clock; the trace context is laid with
 *           `withTelemetryContext`, as the OTLP tracer lays it inside a span.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09 (b): trace context across every async
 *                     hop); ADR 0148 (decision 3); STA-3951.
 */
import { Action } from "@stackra/actions";
import { ActorKind, Clock, messageTraceOf, withTelemetryContext } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { MemoryBrokerPublisherDriver } from "#core/drivers/memory-broker-publisher.driver";
import { MemoryQueueDriver } from "#core/drivers/memory-queue.driver";
import { jobMessageTrace } from "#core/functions/job-message-trace.function";
import { QueueService } from "#core/services/queue.service";

const NOON = new Date(Date.UTC(2026, 11, 9, 12));
const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
const SPAN_ID = "00f067aa0ba902b7";
const TRACEPARENT = `00-${TRACE_ID}-${SPAN_ID}-01`;

class FixedClock extends Clock {
  now(): Date {
    return new Date(NOON);
  }
}

class SendReceiptAction extends Action({
  key: "order.send_receipt",
  actors: [ActorKind.System],
  job: { queue: "mail", timeout: "1m", retries: 2 },
}) {
  async handle(_input: { orderId: string }): Promise<void> {}
}

/** A push made inside a request's span, as the pipeline runs one. */
function pushInsideSpan(queue: QueueService, options = {}) {
  return withTelemetryContext(
    {
      correlationId: "req_checkout",
      traceId: TRACE_ID,
      spanId: SPAN_ID,
      traceFlags: "01",
      tracestate: "vendor=a1",
    },
    () => queue.push(SendReceiptAction, { orderId: "ord_1" }, options),
  );
}

describe("job trace context", () => {
  it("stamps the producing span's trace and the request's id on a pushed job", async () => {
    const driver = new MemoryQueueDriver();
    await pushInsideSpan(new QueueService(driver, new FixedClock()));
    const claim = await driver.reserve("mail", NOON);
    const job = claim === undefined ? undefined : await driver.load(claim.id);
    expect(job).toMatchObject({
      causedBy: "req_checkout",
      traceparent: TRACEPARENT,
      tracestate: "vendor=a1",
    });
    expect(messageTraceOf(job)).toEqual({
      traceparent: TRACEPARENT,
      tracestate: "vendor=a1",
      correlationId: "req_checkout",
    });
  });

  it("keeps a caller's own cause and trace", async () => {
    const driver = new MemoryQueueDriver();
    const own = `00-${"a".repeat(32)}-${"b".repeat(16)}-01`;
    await pushInsideSpan(new QueueService(driver, new FixedClock()), {
      causedBy: "call-1",
      traceparent: own,
    });
    const claim = await driver.reserve("mail", NOON);
    const job = claim === undefined ? undefined : await driver.load(claim.id);
    expect(job?.causedBy).toBe("call-1");
    expect(job?.traceparent).toBe(own);
    // a caller's traceparent is never paired with another trace's tracestate
    expect(job?.tracestate).toBeUndefined();
  });

  it("round-trips through a broker message: at the top and in the body", async () => {
    const driver = new MemoryQueueDriver();
    await pushInsideSpan(new QueueService(driver, new FixedClock()));
    const claim = await driver.reserve("mail", NOON);
    const job = claim === undefined ? undefined : await driver.load(claim.id);
    if (job === undefined) throw new Error("no job");
    const broker = new MemoryBrokerPublisherDriver();
    await broker.publish("queue.mail", { id: job.id, body: job, ...jobMessageTrace(job) });
    const [message] = broker.published.get("queue.mail") ?? [];
    const expected = {
      traceparent: TRACEPARENT,
      tracestate: "vendor=a1",
      correlationId: "req_checkout",
    };
    expect(message).toMatchObject(expected);
    expect(messageTraceOf(message)).toEqual(expected);
    // a transport that keeps only the id and the body (Valkey streams) still names the trace through the body
    expect(messageTraceOf({ id: message?.id, body: message?.body })).toEqual(expected);
  });

  it("writes no trace field for a job queued outside every span and request", async () => {
    const driver = new MemoryQueueDriver();
    await new QueueService(driver, new FixedClock()).push(SendReceiptAction, { orderId: "ord_2" });
    const claim = await driver.reserve("mail", NOON);
    const job = claim === undefined ? undefined : await driver.load(claim.id);
    expect(job === undefined ? undefined : jobMessageTrace(job)).toEqual({});
  });
});
