/**
 * Stackra file contract:
 * Purpose: `CustomHostnameInvalidError`, a custom-hostname call named a value Cloudflare would refuse
 *          (`custom_hostname_invalid`): a host name that is not lower-case and fully qualified, an empty scope, or a
 *          malformed zone or custom hostname id (STA-3549).
 * Boundary: kind `Validation`, retryable false. Its `fieldErrors` name each bad field with a snake_case code, in the
 *           order they were checked; it never echoes a token.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals); ADR 0276 (decision 4); STA-3549.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal of a custom-hostname call with a malformed value.
 *
 * @example
 * throw CustomHostnameInvalidError.create({}, { fieldErrors: { hostname: "invalid_hostname" } });
 */
export class CustomHostnameInvalidError extends Refusal({
  kind: ErrorKind.Validation,
  retryable: false,
}) {}
