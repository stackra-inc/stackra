/**
 * Stackra file contract:
 * Purpose: unit tests of `TopicBrokerPublisherDriver` and `registerBrokerTopics`: a message goes to the topic
 *          registered under its name; an unregistered name rejects; an empty name or a topic without `publish` is
 *          refused at registration; in one process that hosts two members, an event name with two topics is published
 *          to both and a queue name with two topics is refused.
 * Boundary: test only; the topics are plain objects standing in for generated Encore topics.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0148 (decisions 3 and 6).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BrokerPublisher } from "#contracts/index";
import { TopicBrokerPublisherDriver } from "#core/drivers/topic-broker-publisher.driver";
import { registerBrokerTopics } from "#core/functions/register-broker-topics.function";
import type { BrokerTopic } from "#core/types/broker-topic.type";

describe(TopicBrokerPublisherDriver, () => {
  it("publishes to the registered topic", async () => {
    const topic = { publish: vi.fn(async () => "msg-1") };
    registerBrokerTopics([{ name: "orders.order.paid.v1", topic }]);
    registerBrokerTopics([{ name: "orders.order.paid.v1", topic }]);
    const broker = new TopicBrokerPublisherDriver();
    expect(broker).toBeInstanceOf(BrokerPublisher);
    await broker.publish("orders.order.paid.v1", { id: "evt_1", body: { a: 1 } });
    expect(topic.publish).toHaveBeenCalledWith({ id: "evt_1", body: { a: 1 } });
    await expect(broker.publish("nope.v1", { id: "evt_2", body: null })).rejects.toThrow(TypeError);
  });

  it("fans an event out to each member's topic and refuses a job two members could run", async () => {
    const example = { publish: vi.fn(async () => "msg-1") };
    const digest = { publish: vi.fn(async () => "msg-2") };
    registerBrokerTopics([{ name: "actions.usage.recorded.v1", topic: example }]);
    registerBrokerTopics([{ name: "actions.usage.recorded.v1", topic: digest }]);
    const broker = new TopicBrokerPublisherDriver();
    await broker.publish("actions.usage.recorded.v1", { id: "evt_3", body: {} });
    expect(example.publish).toHaveBeenCalledTimes(1);
    expect(digest.publish).toHaveBeenCalledTimes(1);
    registerBrokerTopics([{ name: "queue.default", topic: example }]);
    registerBrokerTopics([{ name: "queue.default", topic: digest }]);
    await expect(broker.publish("queue.default", { id: "job_1", body: {} })).rejects.toThrow(
      /postgres queue driver/,
    );
  });

  it("refuses a bad registration", () => {
    const topic = { publish: async () => undefined };
    expect(() => registerBrokerTopics([{ name: "", topic }])).toThrow(TypeError);
    expect(() => registerBrokerTopics([{ name: "b.v1", topic: {} as BrokerTopic }])).toThrow(
      TypeError,
    );
  });
});
