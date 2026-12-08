/**
 * Stackra file contract:
 * Purpose: `HostedPayment`, a payment the customer finishes on the provider's page: a first subscription payment, a
 *          past-due payment or a credit pack: the reference and the page.
 * Boundary: a type only. The host confirms the outcome through the payments package (its webhook or `reconcile`) and
 *           then calls `SubscriptionService#paymentSucceeded` or `CreditService#grantPurchase` with the reference.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */

/** A hosted payment. */
export interface HostedPayment {
  /** The payment's reference. */
  readonly reference: string;

  /** The provider's page. */
  readonly url: string;
}
