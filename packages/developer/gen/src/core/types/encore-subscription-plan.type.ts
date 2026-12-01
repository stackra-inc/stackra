/**
 * Stackra file contract:
 * Purpose: `EncoreSubscriptionPlan`, the Pub/Sub subscriptions one service holds on integration topics: the relay's
 *          (every topic of the product, by source file) and the typed ones (each consumed wire name, by producer), each
 *          wire with the listener class it is for.
 * Boundary: a type only; built by `encoreSubscriptionsOf`, read by `emitEncoreEvents` (the files) and
 *           `encoreResourcesOf` (the locked names), so both see one set of subscriptions.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4); STA-2933.
 */
import type { EncoreTopicSource } from "#core/types/encore-topic-source.type";

/** The subscriptions of a service. */
export interface EncoreSubscriptionPlan {
  /** The relay listener's subscriptions, when the service has one: its class and the topics, by source. */
  readonly relay?: { readonly class: string; readonly sources: readonly EncoreTopicSource[] };
  /** The typed listeners' subscriptions, by source. */
  readonly typed: readonly EncoreTopicSource[];
  /** The listener class each typed wire name is subscribed for (the first, when several listen). */
  readonly listeners: Readonly<Record<string, string>>;
}
