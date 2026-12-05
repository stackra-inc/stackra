/**
 * Stackra file contract:
 * Purpose: `gatewayFailure(code)`, the error a gateway throws for a refusal of its own: an `Error` whose message and
 *          `code` are the snake_case code (`circuit_open`, `gateway_timeout`, `bad_signature`), so the runtime records
 *          the code and never a text.
 * Boundary: pure; no request or response content in the error.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29); ADR 0100 (decision 9: codes, never text).
 */

/**
 * An error carrying `code`.
 *
 * @example
 * throw gatewayFailure("circuit_open");
 */
export function gatewayFailure(code: string): Error & { readonly code: string } {
  return Object.assign(new Error(code), { code });
}
