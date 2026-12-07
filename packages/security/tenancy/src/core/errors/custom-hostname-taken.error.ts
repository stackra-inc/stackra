/**
 * Stackra file contract:
 * Purpose: `CustomHostnameTakenError`, the host name is already a custom hostname of another scope at the provider
 *          (`custom_hostname_taken`) (STA-3549).
 * Boundary: kind `Conflict`, retryable false. It never names the other scope or its hostname id, so one tenant learns
 *           nothing about another; the platform's support resolves a disputed domain.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals); ADR 0276 (decisions 1 and 2); STA-3549.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal when another scope holds the host name.
 *
 * @example
 * throw CustomHostnameTakenError.create();
 */
export class CustomHostnameTakenError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}
