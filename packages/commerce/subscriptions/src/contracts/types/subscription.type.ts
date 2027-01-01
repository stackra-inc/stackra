/**
 * Stackra file contract:
 * Purpose: `Subscription`, one customer's subscription to a price: its state, the current period, the trial, a plan
 *          change waiting for the next renewal, cancellation and pause, the saved payment method renewals charge, and
 *          the dunning state (failed attempts, the next retry, since when it is past due, and the last decline code).
 * Boundary: a type only. The payment method is the payments package's `SavedMethod` (a token on the connection that
 *           made it), never card data. `market` is the Market the payments package picks the provider by.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (the subscription lifecycle).
 */
import type { SavedMethod } from "@stackra/payments/contracts";

import type { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";

/** A customer's subscription. */
export interface Subscription {
  /** The subscription's id. */
  readonly id: string;

  /** The customer (a user or an account id in the host). */
  readonly customerId: string;

  /** The Market the payments package picks the provider by. */
  readonly market: string;

  /** The price it bills. */
  readonly priceId: string;

  /** A price to switch to at the next renewal. */
  readonly pendingPriceId?: string;

  /** Where it is in its lifecycle. */
  readonly status: SubscriptionStatus;

  /** When the current period (or the trial) started. */
  readonly currentPeriodStart: Date;

  /** When it ends: the next renewal. */
  readonly currentPeriodEnd: Date;

  /** When the trial ends, when it has one. */
  readonly trialEndsAt?: Date;

  /** Whether it ends at the period's end instead of renewing. */
  readonly cancelAtPeriodEnd: boolean;

  /** When it ended. */
  readonly canceledAt?: Date;

  /** When it was paused. */
  readonly pausedAt?: Date;

  /** The saved method renewals charge. */
  readonly method?: SavedMethod;

  /** Failed renewal attempts since the last successful payment. */
  readonly failedAttempts: number;

  /** When dunning tries again. */
  readonly nextRetryAt?: Date;

  /** Since when it is past due. */
  readonly pastDueSince?: Date;

  /**
   * The provider's decline code of the last failed renewal (`insufficient_funds`), so support and the dunning mail can
   * say why. Cleared when a renewal or a hosted payment succeeds; a code, never card data.
   */
  readonly declineCode?: string;

  /** When it was created. */
  readonly createdAt: Date;
}
