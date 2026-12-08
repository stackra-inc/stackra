/**
 * Stackra file contract:
 * Purpose: `StartSubscription`, what starting a subscription takes: the customer, the Market, the price, the pages
 *          the provider returns to, and the page language.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */

/** A subscription to start. */
export interface StartSubscription {
  /** The subscribing customer. */
  readonly customerId: string;

  /** The Market the provider is picked by. */
  readonly market: string;

  /** The price to subscribe to. */
  readonly priceId: string;

  /** Where the provider sends the customer after paying. */
  readonly returnUrl: string;

  /** Where it sends a customer who cancels. */
  readonly cancelUrl: string;

  /** The page language, a BCP 47 tag. */
  readonly locale?: string;
}
