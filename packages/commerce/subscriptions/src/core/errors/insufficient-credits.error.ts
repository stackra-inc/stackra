/**
 * Stackra file contract:
 * Purpose: `InsufficientCreditsError`, the refusal when a customer's live credits are fewer than a use needs.
 * Boundary: a refusal (`failed_precondition`); code `insufficient_credits`, derived from the class name; the fields
 *           are numbers only. The text is `subscriptions::errors.insufficient_credits.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (credit packs); ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";
import { Int } from "@stackra/validation";

/**
 * Thrown by `CreditService#spend`.
 *
 * @example
 * throw InsufficientCreditsError.create({ available: 10, requested: 20 });
 */
export class InsufficientCreditsError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {
  /** Live credits the customer holds. */
  @Int({ min: 0 })
  available!: number;

  /** Credits the use needs. */
  @Int({ min: 0 })
  requested!: number;
}
