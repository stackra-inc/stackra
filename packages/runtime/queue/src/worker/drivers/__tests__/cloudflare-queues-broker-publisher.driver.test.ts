/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareQueuesBrokerPublisherDriver`: it is the `BrokerPublisher` port; a topic is sent to
 *          the producer bound as the prefix plus its SCREAMING_SNAKE name, or to the binding configuration names for it;
 *          the message is `{ id, body }` as JSON with Queues' delay when the message asks for one (rounded up, capped at
 *          12 hours); a message over `maxMessageBytes` is refused with a `RangeError` and a topic with no producer with a
 *          `TypeError` naming the topic and the binding, both before anything is sent; and the shared `BrokerPublisher`
 *          conformance suite passes in full.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked with in-memory producers, as the cache
 *           package's Workers driver test does.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (decision 3); ADR 0142.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BrokerConfig } from "#config/broker.config";
import { BrokerPublisher } from "#contracts/index";
import type { BrokerMessage } from "#contracts/index";
import { runBrokerPublisherConformance } from "#testing/functions/run-broker-publisher-conformance.function";
import { CloudflareQueuesBrokerPublisherDriver } from "#worker/drivers/cloudflare-queues-broker-publisher.driver";

/** The Worker's bindings: in-memory producers that record each send by binding. */
const worker = vi.hoisted(() => {
  const sent: { binding: string; body: unknown; options: unknown }[] = [];
  const producer = (binding: string) => ({
    send: vi.fn(async (body: unknown, options?: unknown) => {
      // oxlint-disable-next-line unicorn/prefer-structured-clone -- a JSON round trip on purpose: Queues sends JSON
      sent.push({ binding, body: JSON.parse(JSON.stringify(body)) as unknown, options });
    }),
    sendBatch: vi.fn(async () => undefined),
  });
  const bindings: Record<string, unknown> = {};
  return { sent, producer, bindings };
});

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

/** A publisher over fresh producers bound as `names`, with `values` as `queue.broker` config. */
function setup(names: readonly string[], values: Record<string, unknown> = {}) {
  worker.sent.splice(0);
  for (const key of Object.keys(worker.bindings)) Reflect.deleteProperty(worker.bindings, key);
  for (const name of names) worker.bindings[name] = worker.producer(name);
  return new CloudflareQueuesBrokerPublisherDriver(
    buildConfig(BrokerConfig, { values: values as never }),
  );
}

describe(CloudflareQueuesBrokerPublisherDriver, () => {
  it("is the BrokerPublisher port", () => {
    expect(setup([])).toBeInstanceOf(BrokerPublisher);
  });

  it("sends a topic to the prefixed SCREAMING_SNAKE binding as JSON", async () => {
    const publisher = setup(["QUEUE_ORDERS_ORDER_PAID_V1"]);
    await publisher.publish("orders.order.paid.v1", { id: "evt_1", body: { total: 5 } });
    expect(worker.sent).toEqual([
      {
        binding: "QUEUE_ORDERS_ORDER_PAID_V1",
        body: { id: "evt_1", body: { total: 5 } },
        options: { contentType: "json" },
      },
    ]);
  });

  it("follows the configured prefix and a per-topic binding", async () => {
    const publisher = setup(["JOBS_QUEUE_NOTES", "NOTES"], {
      cloudflareQueues: {
        bindingPrefix: "JOBS_",
        bindings: { "queue.reports": "NOTES" },
        maxMessageBytes: 131_072,
      },
    });
    await publisher.publish("queue.notes", { id: "job_1", body: {} });
    await publisher.publish("queue.reports", { id: "job_2", body: {} });
    expect(worker.sent.map((sent) => sent.binding)).toEqual(["JOBS_QUEUE_NOTES", "NOTES"]);
  });

  it("asks Queues for the message's delay, rounded up and capped at 12 hours, never sent in the body", async () => {
    const publisher = setup(["QUEUE_QUEUE_NOTES"]);
    await publisher.publish("queue.notes", { id: "job_1", body: {}, delaySeconds: 1.2 });
    await publisher.publish("queue.notes", { id: "job_2", body: {}, delaySeconds: 99_999 });
    await publisher.publish("queue.notes", { id: "job_3", body: {}, delaySeconds: 0 });
    expect(worker.sent.map((sent) => sent.options)).toEqual([
      { contentType: "json", delaySeconds: 2 },
      { contentType: "json", delaySeconds: 43_200 },
      { contentType: "json" },
    ]);
    expect(worker.sent[0]?.body).toEqual({ id: "job_1", body: {} });
  });

  it("refuses a delay that is not a number of seconds", async () => {
    const publisher = setup(["QUEUE_QUEUE_NOTES"]);
    await expect(
      publisher.publish("queue.notes", { id: "job_1", body: {}, delaySeconds: Number.NaN }),
    ).rejects.toBeInstanceOf(RangeError);
    expect(worker.sent).toEqual([]);
  });

  it("refuses a message over the cap before sending it", async () => {
    const publisher = setup(["QUEUE_QUEUE_NOTES"], {
      cloudflareQueues: { bindingPrefix: "QUEUE_", bindings: {}, maxMessageBytes: 64 },
    });
    await expect(
      publisher.publish("queue.notes", { id: "job_1", body: { pad: "x".repeat(64) } }),
    ).rejects.toBeInstanceOf(RangeError);
    expect(worker.sent).toEqual([]);
  });

  it("refuses a topic with no bound producer, naming the topic and the binding", async () => {
    const publisher = setup([]);
    const publishing = publisher.publish("queue.notes", {
      id: "job_1",
      body: { secret: "never in the message" },
    });
    await expect(publishing).rejects.toBeInstanceOf(TypeError);
    await expect(publishing).rejects.toThrow("queue.notes");
    await expect(publishing).rejects.toThrow("QUEUE_QUEUE_NOTES");
    await expect(publishing).rejects.not.toThrow(/never in the message/);
  });

  it("passes the BrokerPublisher conformance suite", async () => {
    const results = await runBrokerPublisherConformance(
      async () => {
        const publisher = setup(["QUEUE_QUEUE_CONFORMANCE", "QUEUE_CONFORMANCE_OTHER_V1"], {
          cloudflareQueues: { bindingPrefix: "QUEUE_", bindings: {}, maxMessageBytes: 1024 },
        });
        const topics: Record<string, string> = {
          QUEUE_QUEUE_CONFORMANCE: "queue.conformance",
          QUEUE_CONFORMANCE_OTHER_V1: "conformance.other.v1",
        };
        return {
          publisher,
          delivered: async () =>
            worker.sent.map((sent) => ({
              topic: topics[sent.binding] ?? sent.binding,
              message: sent.body as BrokerMessage,
            })),
        };
      },
      { maxMessageBytes: 1024 },
    );
    expect(results.map((result) => result.caseId)).toEqual([
      "broker.delivers",
      "broker.topics-apart",
      "broker.at-least-once-id",
      "broker.unknown-topic",
      "broker.too-large",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});
