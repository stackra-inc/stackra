/**
 * Stackra file contract:
 * Purpose: `SubscriptionNotFoundError`, the refusal when no subscription has the id (or it is not the caller's).
 * Boundary: a refusal (`not_found`); code `subscription_not_found`, derived from the class name. The text is
 *           `subscriptions::errors.subscription_not_found.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `SubscriptionService`.
 *
 * @example
 * throw SubscriptionNotFoundError.create();
 */
export class SubscriptionNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {}
