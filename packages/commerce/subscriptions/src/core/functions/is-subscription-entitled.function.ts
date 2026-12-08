/**
 * Stackra file contract:
 * Purpose: `isSubscriptionEntitled`, whether a subscription grants access at `now`: trialing and active ones do (an
 *          active one set to cancel keeps access to its period's end); a past-due one does for the grace days after
 *          it fell past due; incomplete, paused and canceled ones do not.
 * Boundary: a pure function; what access means (the plan's entitlements) is the host's, keyed on the price's plan.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import type { Subscription } from "#contracts/types/subscription.type";

/**
 * True when `subscription` grants access now.
 *
 * @example
 * if (!isSubscriptionEntitled(subscription, rules.graceDays, now)) showPaywall();
 */
export function isSubscriptionEntitled(
  subscription: Subscription,
  graceDays: number,
  now: Date,
): boolean {
  if (
    subscription.status === SubscriptionStatus.Trialing ||
    subscription.status === SubscriptionStatus.Active
  )
    return true;
  if (subscription.status !== SubscriptionStatus.PastDue) return false;
  return now.getTime() - (subscription.pastDueSince ?? now).getTime() < graceDays * 86_400_000;
}
