/**
 * Stackra file contract:
 * Purpose: `SubscriptionStatus`, where a subscription is in its lifecycle: waiting for its first payment, in its
 *          trial, active, past due (a renewal failed and dunning retries it), paused, or canceled.
 * Boundary: an `Enum.of` value plus the type of the same name. `isSubscriptionEntitled` says which states grant
 *           access (past due only within the grace days). Labels are `subscriptions::enums.subscription_status.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (the subscription lifecycle).
 */
import { Enum } from "@stackra/contracts";

/**
 * The lifecycle states.
 *
 * @example
 * if (subscription.status === SubscriptionStatus.PastDue) showUpdatePaymentBanner();
 */
export const SubscriptionStatus = Enum.of({
  /** Created; its first payment has not succeeded yet. */
  Incomplete: "incomplete",
  /** In its free trial. */
  Trialing: "trialing",
  /** Paid for the current period. */
  Active: "active",
  /** A renewal failed; dunning retries it. */
  PastDue: "past_due",
  /** Paused by the customer; nothing renews. */
  Paused: "paused",
  /** Ended. */
  Canceled: "canceled",
});

/** One of the codes above. */
export type SubscriptionStatus = Enum.Value<typeof SubscriptionStatus>;
