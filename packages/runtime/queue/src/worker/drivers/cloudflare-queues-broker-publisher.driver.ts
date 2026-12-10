/**
 * Stackra file contract:
 * Purpose: the Cloudflare Queues driver of the `BrokerPublisher` port (`queue.broker.driver: "cloudflare_queues"`):
 *          publishes each broker message to the Queues producer bound for its topic, so the outbox's broker event
 *          publisher and the `cloudflare_queues` queue driver reach Cloudflare Queues through the same port the
 *          engine target's `topic` driver serves (ADR 0542 decision 4).
 * Boundary: the binding of a topic is `queue.broker.cloudflareQueues.bindings[topic]` when set, else
 *           `bindingPrefix` plus the topic in SCREAMING_SNAKE (`queue.notes` gives `QUEUE_QUEUE_NOTES` with the default
 *           prefix): never a literal, and the same rule (`queuesBindingOf`) gen names the binding by in the build facts.
 *           A topic with no bound producer rejects with a `TypeError` naming the topic and the binding, never the
 *           body. A message over `maxMessageBytes` (Queues' 128 KB cap by default) rejects with a `RangeError` before
 *           anything is sent, so nothing is silently cut. The message sent is `{ id, body }` as JSON; its
 *           `delaySeconds` hint becomes Queues' own delay, clamped to Queues' 12-hour cap (a longer wait is the queue
 *           driver's to split). Delivery is at least once; consumers dedupe by message id (the inbox and the job row
 *           do). The binding is read on each publish, so a Worker's bindings are never cached across requests.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decision 3: the broker port); ADR 0511.
 */
import { Driver } from "@stackra/container";

import type { BrokerConfig } from "#config/broker.config";
import { BrokerPublisher } from "#contracts/ports/broker-publisher.port";
import type { BrokerMessage } from "#contracts/types/broker-message.type";
import { queuesBindingOf } from "#core/functions/queues-binding-of.function";
import { CLOUDFLARE_QUEUES_LIMITS } from "#worker/constants/cloudflare-queues-limits.constant";
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { QueuesProducer } from "#worker/types/queues-producer.type";

/** Measures a message's JSON in bytes, as Queues counts it. */
const ENCODER = new TextEncoder();

/** Whether `value` is a Queues producer binding (it has `send`). */
function isProducer(value: unknown): value is QueuesProducer {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { readonly send?: unknown }).send === "function"
  );
}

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
   * @throws TypeError when no producer is bound for `topic`, or the body is not JSON-serialisable.
   * @throws RangeError when the message is over `maxMessageBytes`, or its delay is not a number of seconds.
   */
  async publish(topic: string, message: BrokerMessage): Promise<void> {
    const settings = this.config.cloudflareQueues;
    const binding = queuesBindingOf(topic, settings);
    // the producer's trace context travels beside the body (ids only), so the consumer continues the trace
    const { traceparent, tracestate, correlationId } = message;
    const payload = {
      id: message.id,
      body: message.body,
      ...(traceparent === undefined ? {} : { traceparent }),
      ...(tracestate === undefined ? {} : { tracestate }),
      ...(correlationId === undefined ? {} : { correlationId }),
    };
    // A body with no JSON form (a cycle, a bigint) throws its TypeError here, before anything is sent.
    const bytes = ENCODER.encode(JSON.stringify(payload)).byteLength;
    if (bytes > settings.maxMessageBytes)
      throw new RangeError(
        `Broker message ${message.id} for ${topic} is ${bytes} bytes, over queue.broker.cloudflareQueues.maxMessageBytes (${settings.maxMessageBytes})`,
      );
    const producer = workerBinding(binding);
    if (!isProducer(producer))
      throw new TypeError(
        `No Cloudflare Queues producer is bound as ${binding} for topic ${topic}: the Worker's build facts list it, or queue.broker.cloudflareQueues.bindings names another`,
      );
    const delaySeconds = delayOf(message);
    await producer.send(payload, {
      contentType: "json",
      ...(delaySeconds > 0 ? { delaySeconds } : {}),
    });
  }
}

/**
 * The whole seconds `message` asks Queues to wait, clamped to Queues' cap; `0` for none.
 *
 * @throws RangeError when the hint is not a finite number.
 */
function delayOf(message: BrokerMessage): number {
  const { delaySeconds } = message;
  if (delaySeconds === undefined) return 0;
  if (!Number.isFinite(delaySeconds))
    throw new RangeError(
      `Broker message ${message.id} has a delay that is not a number of seconds`,
    );
  return Math.min(Math.max(0, Math.ceil(delaySeconds)), CLOUDFLARE_QUEUES_LIMITS.maxDelaySeconds);
}
