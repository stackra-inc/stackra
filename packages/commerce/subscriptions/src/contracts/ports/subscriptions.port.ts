/**
 * Stackra file contract:
 * Purpose: the `Subscriptions` port: where subscriptions are kept, and which are due for a renewal or a dunning retry.
 * Boundary: an abstract class that is its own token. `save` writes the whole subscription. `due` answers active and
 *           trialing subscriptions whose period ended and past-due ones whose retry time came, oldest first.
 *           `hasTrialed` answers from every subscription the customer ever had, ended ones included, so a trial is
 *           given once per customer however often they cancel and start again. The memory driver
 *           (`MemorySubscriptionsDriver`) serves tests and one-process hosts.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import { Port } from "@stackra/contracts";

import type { Subscription } from "#contracts/types/subscription.type";

/**
 * Keeps the subscriptions.
 *
 * @example
 * for (const subscription of await subscriptions.due(now, 100)) await service.renew(subscription, rules, now);
 */
export abstract class Subscriptions extends Port {
  /** Subscription `id`, or null. */
  abstract find(id: string): Promise<Subscription | null>;

  /** The customer's subscriptions that have not ended, newest first. */
  abstract ofCustomer(customerId: string): Promise<readonly Subscription[]>;

  /**
   * Whether customer `customerId` ever started a trial: any of their subscriptions, ended or not, has a `trialEndsAt`.
   * A durable driver answers it from the stored rows (an index on the customer), never from the live ones only.
   */
  abstract hasTrialed(customerId: string): Promise<boolean>;

  /** Writes `subscription` whole. */
  abstract save(subscription: Subscription): Promise<void>;

  /** At most `limit` subscriptions due for a renewal or a retry at `now`. */
  abstract due(now: Date, limit: number): Promise<readonly Subscription[]>;
}
