/**
 * Stackra file contract:
 * Purpose: `subscriptionViewOf`, a subscription as its customer sees it, with whether it grants access now.
 * Boundary: a pure function; the saved payment token is left out.
 * Runtime: node
 * Governing contract: STA-3541.
 */
import type { Subscription } from "#contracts/types/subscription.type";
import { isSubscriptionEntitled } from "#core/functions/is-subscription-entitled.function";
import { SubscriptionView } from "#node/schemas/subscription-view.schema";

/**
 * The view of `subscription` at `now`.
 *
 * @example
 * return subscriptionViewOf(subscription, rules.graceDays, ctx.now());
 */
export function subscriptionViewOf(
  subscription: Subscription,
  graceDays: number,
  now: Date,
): SubscriptionView {
  return SubscriptionView.create({
    id: subscription.id,
    priceId: subscription.priceId,
    ...(subscription.pendingPriceId === undefined
      ? {}
      : { pendingPriceId: subscription.pendingPriceId }),
    status: subscription.status,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    ...(subscription.trialEndsAt === undefined ? {} : { trialEndsAt: subscription.trialEndsAt }),
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    ...(subscription.canceledAt === undefined ? {} : { canceledAt: subscription.canceledAt }),
    failedAttempts: subscription.failedAttempts,
    ...(subscription.nextRetryAt === undefined ? {} : { nextRetryAt: subscription.nextRetryAt }),
    entitled: isSubscriptionEntitled(subscription, graceDays, now),
  });
}
