/**
 * Stackra file contract:
 * Purpose: `ownSubscription`, subscription `id` when it belongs to `customerId`; another customer's subscription is
 *          answered as not found, so its existence never leaks.
 * Boundary: a function over `SubscriptionService#require`.
 * Runtime: node
 * Governing contract: STA-3541.
 */
import type { Subscription } from "#contracts/types/subscription.type";
import { SubscriptionNotFoundError } from "#core/errors/subscription-not-found.error";
import type { SubscriptionService } from "#core/services/subscription.service";

/**
 * The caller's subscription.
 *
 * @example
 * const subscription = await ownSubscription(this.subscriptions, input.subscriptionId, ctx.actor.id);
 * @throws SubscriptionNotFoundError when it does not exist or is another customer's.
 */
export async function ownSubscription(
  service: SubscriptionService,
  id: string,
  customerId: string,
): Promise<Subscription> {
  const subscription = await service.require(id);
  if (subscription.customerId !== customerId) throw SubscriptionNotFoundError.create();
  return subscription;
}
