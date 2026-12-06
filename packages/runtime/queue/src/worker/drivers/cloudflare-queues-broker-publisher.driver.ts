/**
 * Stackra file contract:
 * Purpose: the Cloudflare Queues driver of the `BrokerPublisher` port (`queue.broker.driver: "cloudflare_queues"`):
 *          publishes each broker message to the Queues producer bound for its topic, so the outbox's broker event
 *          publisher and the `cloudflare_queues` queue driver reach Cloudflare Queues through the same port the
 *          engine target's `topic` driver serves (ADR 0542 decision 4).
 * Boundary: the binding of a topic is `queue.broker.cloudflareQueues.bindings[topic]` when set, else
 *           `bindingPrefix` plus the topic in SCREAMING_SNAKE (`queue.notes` gives `QUEUE_QUEUE_NOTES` with the default
 *           prefix): never a literal. A topic with no bound producer throws a `TypeError` naming the binding, not the
 *           body. A body over `maxMessageBytes` (Queues' 128 KB cap by default) throws a `RangeError` before sending,
 *           so nothing is silently cut. Delivery is at least once; consumers dedupe by message id (the inbox and the
 *           job's unique key do).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decision 3: the broker port); ADR 0511.
 */
import { Driver } from "@stackra/container";

import type { BrokerConfig } from "#config/broker.config";
import { BrokerPublisher } from "#contracts/ports/broker-publisher.port";
import type { BrokerMessage } from "#contracts/types/broker-message.type";

/**
 * Publishes broker messages to Cloudflare Queues.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { queue: { broker: { driver: cloudflare_queues } } }
 */
export class CloudflareQueuesBrokerPublisherDriver extends Driver(BrokerPublisher) {
  /** The broker settings: the binding prefix, the per-topic bindings and the message cap. */
  protected readonly config: BrokerConfig;

  /**
   * @param config - `queue.broker.cloudflareQueues` names the producer bindings.
   */
  constructor(config: BrokerConfig) {
    super();
    this.config = config;
  }

  /**
   * Sends `message` to the producer of `topic`.
   *
   * @throws Error always, until lane `queue` (STA-3397) fills it.
   */
  publish(_topic: string, _message: BrokerMessage): Promise<void> {
    throw new Error(
      "not implemented in contract: CloudflareQueuesBrokerPublisherDriver.publish (STA-3397, lane queue)",
    );
  }
}
