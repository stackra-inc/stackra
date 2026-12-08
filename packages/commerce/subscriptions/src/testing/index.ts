/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/subscriptions: `FakeSubscriptionPayments` for
 *          consumers' tests, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; never imported by production code.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0269.
 */
export { FakeSubscriptionPayments } from "#testing/fake-subscription-payments.fake";
