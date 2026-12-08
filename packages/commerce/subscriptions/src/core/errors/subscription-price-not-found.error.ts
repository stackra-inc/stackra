/**
 * Stackra file contract:
 * Purpose: `SubscriptionPriceNotFoundError`, the refusal of a price id the catalogue does not hold.
 * Boundary: a refusal (`not_found`); code `subscription_price_not_found`, derived from the class name. The text is
 *           `subscriptions::errors.subscription_price_not_found.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `SubscriptionService`.
 *
 * @example
 * throw SubscriptionPriceNotFoundError.create();
 */
export class SubscriptionPriceNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {}
