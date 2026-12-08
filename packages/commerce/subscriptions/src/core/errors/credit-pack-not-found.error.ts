/**
 * Stackra file contract:
 * Purpose: `CreditPackNotFoundError`, the refusal of a credit pack code the catalogue does not hold.
 * Boundary: a refusal (`not_found`); code `credit_pack_not_found`, derived from the class name. The text is
 *           `subscriptions::errors.credit_pack_not_found.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `CreditService`.
 *
 * @example
 * throw CreditPackNotFoundError.create();
 */
export class CreditPackNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {}
