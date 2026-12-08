/**
 * Stackra file contract:
 * Purpose: `StoreReviewSignInRefusedError`, the one refusal of a store review sign-in check (`store_review_sign_in_refused`):
 *          a wrong code, an address that is not the review address, the feature off, or the review code missing or
 *          malformed (the path fails closed).
 * Boundary: kind `Unauthenticated`, not retryable. It carries no detail, so a refusal never tells which check failed,
 *           whether the address is the review address or whether the code is set; the reason goes to the audit entry
 *           and the log as a code only.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0140 (envelope and kinds).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal of every failed store review sign-in check.
 *
 * @example
 * throw StoreReviewSignInRefusedError.create();
 */
export class StoreReviewSignInRefusedError extends Refusal({
  kind: ErrorKind.Unauthenticated,
  retryable: false,
}) {}
