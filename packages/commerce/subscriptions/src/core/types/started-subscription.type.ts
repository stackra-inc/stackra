/**
 * Stackra file contract:
 * Purpose: `StartedSubscription`, what starting gave: the subscription and, unless it starts with a trial, the hosted
 *          page of its first payment.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import type { HostedPayment } from "#contracts/types/hosted-payment.type";
import type { Subscription } from "#contracts/types/subscription.type";

/** A started subscription. */
export interface StartedSubscription {
  /** The subscription (incomplete, or trialing). */
  readonly subscription: Subscription;

  /** The first payment's page; absent for a trial. */
  readonly payment?: HostedPayment;
}
