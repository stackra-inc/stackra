/**
 * Stackra file contract:
 * Purpose: the topic driver of the `BrokerPublisher` port (driver name `topic`): publishes to the broker topic gen
 *          registered under the name, so a service's events and jobs ride the Encore Pub/Sub topics gen emits in SaaS.
 * Boundary: holds no connection: the topics are the generated objects `registerBrokerTopics` recorded, structurally
 *           typed, so this package never imports `encore.dev`. A name with no registered topic rejects with a
 *           TypeError: a missing topic is a wiring bug that the relay's retry and dead letter make visible. In one
 *           process that hosts several members (a local dev run), a name may hold one topic per member (STA-3273): an
 *           event is published to each, so every member's subscribers hear it, and a job (`queue.<name>`) is refused,
 *           since it could run in another member's container. A self-hosted process hosts one member, and gen
 *           registers only a hosted member's topics, so there an event never fans out to another member's topic.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 3 and 6); ADR 0142 (decision 1); ADR 0078 (decision 8: no `encore.dev` in
 *                     packages); ADR 0266 (decision 4.3: encore-pubsub).
 */
import { Driver } from "@stackra/container";

import { BrokerPublisher } from "#contracts/index";
import type { BrokerMessage } from "#contracts/index";
import { BROKER_TOPICS } from "#core/constants/broker-topics.constant";

/**
 * Publishes to the generated topics.
 *
 * @example
 * registerBrokerTopics([{ name: "orders.order.paid.v1", topic: orderPaidTopic }]);
 * await new TopicBrokerPublisherDriver().publish("orders.order.paid.v1", { id, body });
 */
export class TopicBrokerPublisherDriver extends Driver(BrokerPublisher) {
  /** Hands `message` to `topic`, resolving once it is held. */
  async publish(topic: string, message: BrokerMessage): Promise<void> {
    const targets = BROKER_TOPICS.get(topic) ?? [];
    if (targets.length === 0)
      throw new TypeError(
        `No broker topic is registered as ${topic}: registerBrokerTopics lists them`,
      );
    if (targets.length > 1 && topic.startsWith("queue."))
      throw new TypeError(
        `${targets.length} members of this process have a ${topic} topic, so a broker-delivered job could run in the wrong one: keep their jobs in the postgres queue driver`,
      );
    for (const target of targets) await target.publish(message);
  }
}
