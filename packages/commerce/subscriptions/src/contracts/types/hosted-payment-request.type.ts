/**
 * Stackra file contract:
 * Purpose: `HostedPaymentRequest`, what `SubscriptionPayments#checkout` opens: the reference, the Market, the amount,
 *          the description, whether to save the method for renewals, the customer and the return pages.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import type { Money } from "@stackra/money";

/** A hosted payment to open. */
export interface HostedPaymentRequest {
  /** One payment per reference. */
  readonly reference: string;

  /** The Market the provider is picked by. */
  readonly market: string;

  /** The amount to pay. */
  readonly amount: Money;

  /** What the customer sees. */
  readonly description: string;

  /** Keep the method as a token for merchant-initiated renewals. */
  readonly saveMethod: boolean;

  /** Where the provider sends the customer after paying. */
  readonly returnUrl: string;

  /** Where it sends a customer who cancels. */
  readonly cancelUrl: string;

  /** The page language, a BCP 47 tag. */
  readonly locale?: string;
}
