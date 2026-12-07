/**
 * Stackra file contract:
 * Purpose: `EncoreTopicSource`, one import of Pub/Sub topics a service subscribes to: the producer's generated events
 *          file, the wire names subscribed from it, and the producing service, which the generated subscriptions hand
 *          the inbox as the topic's owner (STA-1792).
 * Boundary: a type only; part of `EncoreSubscriptionPlan`.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4); ADR 0509 (decision 7); ADR 0511 (decision 11); STA-2933; STA-1792.
 */

/** One import of topics: the generated events file, the wire names subscribed from it and the service that owns them. */
export interface EncoreTopicSource {
  /** The specifier of the producer's generated events file, relative to the service's Encore folder. */
  readonly from: string;
  /** The wire names subscribed from it, in order. */
  readonly wires: readonly string[];
  /**
   * The member key of the service whose generated events file declares these topics: the owner each subscription
   * hands the inbox, the verified producer when the relay's stamp agrees (STA-1792).
   */
  readonly producer: string;
}
