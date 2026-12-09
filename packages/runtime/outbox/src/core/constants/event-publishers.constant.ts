/**
 * Stackra file contract:
 * Purpose: `EVENT_PUBLISHERS`, the names of the `EventPublisher` drivers this package ships, the values
 *          `outbox.publisher` takes: `broker` (`BrokerEventPublisherDriver`, isomorphic: the relay publishes each
 *          integration event through @stackra/queue's `BrokerPublisher`, which is Cloudflare Queues on the Workers
 *          target, Encore Pub/Sub or a Valkey stream on the engine) and `inbox` (`InboxEventPublisherDriver`, Node only:
 *          straight into this service's own inbox, for a single process).
 * Boundary: internal; read by the shipped config schema and the driver-name registry entry. The first name is the
 *           schema's default, so a service that sets nothing publishes through the broker on every target (STA-3846).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (decision 1: transports are drivers); ADR 0294 (decision 16); ADR 0542 (decision 4:
 *                     events reach Cloudflare Queues through the broker driver).
 */

/** The `EventPublisher` drivers of this package, by name; the first is the default. */
export const EVENT_PUBLISHERS = ["broker", "inbox"] as const;
