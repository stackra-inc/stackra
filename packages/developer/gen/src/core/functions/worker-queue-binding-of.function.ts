/**
 * Stackra file contract:
 * Purpose: `workerQueueBindingOf`, the Cloudflare Queues producer binding gen names for a broker topic in a Workers
 *          service's build facts: `bindings[topic]` when runway's `queue.broker.cloudflareQueues` names one, else
 *          `bindingPrefix` plus the topic in SCREAMING_SNAKE (`queue.notes` gives `QUEUE_QUEUE_NOTES`). The mirror of
 *          @stackra/queue's `queuesBindingOf`, the rule the Workers publisher reads a binding by, so the binding Runway
 *          renders from these facts is the binding the driver reads (ADR 0542 decision 4).
 * Boundary: pure. gen does not import @stackra/queue (the runtime is not gen's dependency), so the rule is kept twice
 *           and both copies are tested against the one fixture, `queues-binding-cases.tsv` beside `queuesBindingOf`'s
 *           tests. A topic with no letter or digit throws, as the runtime's does.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: Cloudflare Queues; configuration, not code); ADR 0148 (decision 3).
 */

/**
 * The producer binding of `topic` under `settings`.
 *
 * @throws RangeError when `topic` has no letter or digit.
 * @example
 * workerQueueBindingOf("orders.order.paid.v1", { bindingPrefix: "QUEUE_", bindings: {} }); // "QUEUE_ORDERS_ORDER_PAID_V1"
 */
export function workerQueueBindingOf(
  topic: string,
  settings: { readonly bindingPrefix: string; readonly bindings: Readonly<Record<string, string>> },
): string {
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
