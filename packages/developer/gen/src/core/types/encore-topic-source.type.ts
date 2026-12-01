/**
 * Stackra file contract:
 * Purpose: `EncoreTopicSource`, one import of Pub/Sub topics a service subscribes to: the producer's generated events
 *          file and the wire names subscribed from it.
 * Boundary: a type only; part of `EncoreSubscriptionPlan`.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4); STA-2933.
 */

/** One import of topics: the generated events file and the wire names subscribed from it. */
export interface EncoreTopicSource {
  /** The specifier of the producer's generated events file, relative to the service's Encore folder. */
  readonly from: string;
  /** The wire names subscribed from it, in order. */
  readonly wires: readonly string[];
}
