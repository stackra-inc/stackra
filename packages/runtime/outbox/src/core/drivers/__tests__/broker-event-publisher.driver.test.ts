/**
 * Stackra file contract:
 * Purpose: unit tests of `BrokerEventPublisherDriver`: it is the `EventPublisher` port and publishes each envelope to
 *          the topic of its wire name with the event id as message id, passing a broker rejection to the relay; an
 *          event published again (at-least-once delivery) keeps its id, the idempotency key the inbox claims; the
 *          envelope's trace context (`meta.traceparent`, `meta.tracestate`, `meta.correlationId`) rides at the top of
 *          the broker message too and round-trips to the consumer's `messageTraceOf` (STA-3951).
 * Boundary: test only; @stackra/queue's memory broker stands in for the broker.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142 (decision 1); ADR 0148 (decision 3); ADR 0147 (amendment of
 *                     2026-12-09 (b)).
 */
import { messageTraceOf } from "@stackra/contracts";
import { MemoryBrokerPublisherDriver } from "@stackra/queue";
import { describe, expect, it } from "@stackra/testing";

import { EventPublisher } from "#contracts/index";
import type { EventEnvelope } from "#contracts/index";
import { BrokerEventPublisherDriver } from "#core/drivers/broker-event-publisher.driver";

const ENVELOPE: EventEnvelope = {
  id: "evt_01j9z3k4m5n6p7q8r9s0t1v2w3",
  type: "orders.order.paid.v1",
  occurredAt: "2026-10-25T09:00:00.000Z",
  meta: {},
  data: { orderId: "ord_1" },
};

describe(BrokerEventPublisherDriver, () => {
  it("publishes the envelope to the topic of its wire name", async () => {
    const broker = new MemoryBrokerPublisherDriver();
    const publisher = new BrokerEventPublisherDriver(broker);
    expect(publisher).toBeInstanceOf(EventPublisher);
    await publisher.publish(ENVELOPE);
    expect(broker.published.get("orders.order.paid.v1")).toEqual([
      { id: ENVELOPE.id, body: ENVELOPE },
    ]);
  });

  it("publishes a redelivered event under the same message id, so the inbox runs it once", async () => {
    const broker = new MemoryBrokerPublisherDriver();
    const publisher = new BrokerEventPublisherDriver(broker);
    // At least once: a relay that stops after the send and before the delete publishes the same row again.
    await publisher.publish(ENVELOPE);
    await publisher.publish(ENVELOPE);
    expect(broker.published.get("orders.order.paid.v1")?.map((message) => message.id)).toEqual([
      ENVELOPE.id,
      ENVELOPE.id,
    ]);
  });

  it("carries the envelope's trace context on the message, read back whole by the consumer", async () => {
    const broker = new MemoryBrokerPublisherDriver();
    const trace = {
      traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
      tracestate: "vendor=a1",
      correlationId: "req_checkout",
    };
    const traced: EventEnvelope = { ...ENVELOPE, meta: { ...trace } };
    await new BrokerEventPublisherDriver(broker).publish(traced);
    const [message] = broker.published.get("orders.order.paid.v1") ?? [];
    expect(message).toEqual({ id: ENVELOPE.id, body: traced, ...trace });
    expect(messageTraceOf(message)).toEqual(trace);
    // the body alone (a transport that keeps only the id and body) still names it, through the envelope's meta
    expect(messageTraceOf({ id: message?.id, body: message?.body })).toEqual(trace);
  });

  it("passes a broker rejection on", async () => {
    const broker = new MemoryBrokerPublisherDriver();
    broker.publish = () => Promise.reject(new Error("broker down"));
    await expect(new BrokerEventPublisherDriver(broker).publish(ENVELOPE)).rejects.toThrow(
      "broker down",
    );
  });
});
