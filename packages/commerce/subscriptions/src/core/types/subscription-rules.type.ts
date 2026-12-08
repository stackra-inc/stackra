/**
 * Stackra file contract:
 * Purpose: `SubscriptionRules`, the dashboard settings the subscription service applies: the dunning retry days and
 *          the grace days.
 * Boundary: a type only; the node layer resolves `SubscriptionsSettings` and passes this in.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */

/** The resolved billing settings. */
export interface SubscriptionRules {
  /** Days after the first failure on which dunning retries, ascending; empty cancels at the first failure. */
  readonly retryDays: readonly number[];

  /** Days a past-due customer keeps access. */
  readonly graceDays: number;
}
