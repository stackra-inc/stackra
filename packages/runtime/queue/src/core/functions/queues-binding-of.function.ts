/**
 * Stackra file contract:
 * Purpose: `queuesBindingOf`, the Cloudflare Queues producer binding of a broker topic: `bindings[topic]` when the
 *          configuration names one, else `bindingPrefix` plus the topic in SCREAMING_SNAKE (`queue.notes` with the
 *          default prefix gives `QUEUE_QUEUE_NOTES`, `orders.order.paid.v1` gives `QUEUE_ORDERS_ORDER_PAID_V1`). The
 *          one rule the Workers publisher reads a binding by and gen's `workerQueuesOf` names the binding by in the
 *          build facts, so the binding Runway renders is the binding the driver reads (ADR 0542 decision 4).
 * Boundary: pure. Every name comes from `queue.broker.cloudflareQueues` (configuration, not code); gen keeps a mirror of
 *           this rule, and both are tested against the one fixture `queues-binding-cases.tsv` beside this file's tests.
 *           A topic with no letter or digit has no binding and throws, so a typo never maps to the bare prefix.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: Cloudflare Queues; configuration, not code); ADR 0148 (decision 3: the
 *                     broker port).
 */

/** The parts of `queue.broker.cloudflareQueues` a binding is named from. */
interface QueuesBindingSettings {
  /** Put in front of the topic's SCREAMING_SNAKE name. */
  readonly bindingPrefix: string;
  /** A topic's binding when it is not the prefixed name, by topic. */
  readonly bindings: Readonly<Record<string, string>>;
}

/**
 * The producer binding of `topic`.
 *
 * @throws RangeError when `topic` has no letter or digit.
 * @example
 * queuesBindingOf("orders.order.paid.v1", { bindingPrefix: "QUEUE_", bindings: {} }); // "QUEUE_ORDERS_ORDER_PAID_V1"
 */
export function queuesBindingOf(topic: string, settings: QueuesBindingSettings): string {
  // An own property only, so a topic named like an Object prototype member never reads one.
  if (Object.hasOwn(settings.bindings, topic)) return settings.bindings[topic] as string;
  const snake = topic
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replaceAll(/[^A-Za-z0-9]+/g, "_")
    .replaceAll(/^_+|_+$/g, "")
    .toUpperCase();
  if (snake === "")
    throw new RangeError(`Broker topic "${topic}" has no letter or digit to name a binding by`);
  return `${settings.bindingPrefix}${snake}`;
}
