/**
 * Stackra file contract:
 * Purpose: unit tests of `runBrokerPublisherConformance`: the memory publisher passes it (less `broker.unknown-topic`
 *          and `broker.too-large`: it routes every topic and has no cap, by its file contract), the generated-topic
 *          publisher passes it (less `broker.too-large`: the engine's Pub/Sub keeps its own cap), skipped cases are not
 *          run, and a driver that breaks a rule gets that case's mismatch, a throw included, never a crashed run.
 * Boundary: test only; the generated topics are in-memory stand-ins registered with `registerBrokerTopics`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142 (every driver passes its port's suite); ADR 0542.
 */
import { Driver } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";

import { BrokerPublisher } from "#contracts/index";
import type { BrokerMessage } from "#contracts/index";
import { MemoryBrokerPublisherDriver } from "#core/drivers/memory-broker-publisher.driver";
import { TopicBrokerPublisherDriver } from "#core/drivers/topic-broker-publisher.driver";
import { registerBrokerTopics } from "#core/functions/register-broker-topics.function";
import { runBrokerPublisherConformance } from "#testing/functions/run-broker-publisher-conformance.function";

/** What reached the generated topics, as Encore Pub/Sub would hold it. */
const held: { topic: string; message: BrokerMessage }[] = [];

registerBrokerTopics(
  ["queue.conformance", "conformance.other.v1"].map((name) => ({
    name,
    topic: {
      publish: async (message: BrokerMessage) => {
        // oxlint-disable-next-line unicorn/prefer-structured-clone -- a JSON round trip on purpose: it is what the wire does
        held.push({ topic: name, message: JSON.parse(JSON.stringify(message)) as BrokerMessage });
        return message.id;
      },
    },
  })),
);

/** A publisher that rewrites ids and delivers to every topic: it breaks the id and topic rules. */
class CarelessPublisher extends Driver(BrokerPublisher) {
  readonly log: { topic: string; message: BrokerMessage }[] = [];

  async publish(_topic: string, message: BrokerMessage): Promise<void> {
    this.log.push({ topic: "queue.conformance", message: { ...message, id: `${message.id}!` } });
  }
}

describe(runBrokerPublisherConformance, () => {
  it("passes the memory publisher, less the cases its contract waives", async () => {
    const results = await runBrokerPublisherConformance(
      async () => {
        const publisher = new MemoryBrokerPublisherDriver();
        return {
          publisher,
          delivered: async () =>
            [...publisher.published].flatMap(([topic, messages]) =>
              messages.map((message) => ({ topic, message })),
            ),
        };
      },
      { skip: ["broker.unknown-topic", "broker.too-large"] },
    );
    expect(results.map((result) => result.caseId)).toEqual([
      "broker.delivers",
      "broker.topics-apart",
      "broker.at-least-once-id",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("passes the generated-topic publisher, less the cap Pub/Sub keeps itself", async () => {
    const results = await runBrokerPublisherConformance(
      async () => {
        held.splice(0);
        return { publisher: new TopicBrokerPublisherDriver(), delivered: async () => [...held] };
      },
      { skip: ["broker.too-large"] },
    );
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("reports each broken rule as that case's mismatch", async () => {
    const results = await runBrokerPublisherConformance(async () => {
      const publisher = new CarelessPublisher();
      return { publisher, delivered: async () => publisher.log };
    });
    const missed = Object.fromEntries(
      results.map((result) => [result.caseId, result.mismatches.length]),
    );
    expect(missed).toEqual({
      "broker.delivers": 1,
      "broker.topics-apart": 2,
      "broker.at-least-once-id": 1,
      "broker.unknown-topic": 2,
      "broker.too-large": 2,
    });
  });

  it("reports a case that throws as a miss of that case", async () => {
    const results = await runBrokerPublisherConformance(
      async () => ({
        publisher: new MemoryBrokerPublisherDriver(),
        delivered: () => Promise.reject(new Error("reader down")),
      }),
      {
        skip: [
          "broker.topics-apart",
          "broker.at-least-once-id",
          "broker.unknown-topic",
          "broker.too-large",
        ],
      },
    );
    expect(results).toEqual([{ caseId: "broker.delivers", mismatches: ["threw: reader down"] }]);
  });
});
