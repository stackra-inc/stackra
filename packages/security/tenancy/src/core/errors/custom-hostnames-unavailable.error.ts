/**
 * Stackra file contract:
 * Purpose: `CustomHostnamesUnavailableError`, the custom-hostname provider did not answer usefully
 *          (`custom_hostnames_unavailable`): a timeout, a network failure, a 429 or a 5xx from Cloudflare (STA-3549).
 * Boundary: kind `Unavailable`, retryable true: the poll or the caller tries again later. The cause names the method,
 *           the path and the status, never a token or a response body.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals); ADR 0276; STA-3549.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal when the provider is unreachable or overloaded.
 *
 * @example
 * throw CustomHostnamesUnavailableError.create({}, { cause });
 */
export class CustomHostnamesUnavailableError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {}
