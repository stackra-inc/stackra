/**
 * Stackra file contract:
 * Purpose: `gatewayFailure(code, fault)`, the error a gateway throws for a refusal of its own: an `Error` whose message
 *          and `code` are the snake_case code (`circuit_open`, `gateway_timeout`, `bad_signature`), and whether the
 *          provider is at fault (`fault`), so the breaker counts only real provider failures: a turn the gateway
 *          refuses before calling (`tools_not_supported`), a client error (a 4xx other than 408 and 429) or the
 *          caller's abort is not one.
 * Boundary: pure; no request or response content in the error.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29); ADR 0100 (decision 9: codes, never text).
 */

/**
 * An error carrying `code` and whether the provider is at fault.
 *
 * @example
 * throw gatewayFailure("tools_not_supported", false);
 */
export function gatewayFailure(
  code: string,
  fault = true,
): Error & { readonly code: string; readonly fault: boolean } {
  return Object.assign(new Error(code), { code, fault });
}
