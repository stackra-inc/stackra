/**
 * Stackra file contract:
 * Purpose: `ForwardedFactsOptions`, the second argument of `forwardedFacts`: the key the visitor's address is signed
 *          with.
 * Boundary: a type only; the key is a secret read from the Worker's validated env, never logged. The services verify
 *           the address under their edge signing keys (`STACKRA_EDGE_SIGNING_KEYS`, STA-3968), so the key passed here is
 *           the edge signing key the Worker already signs its edge headers with (`GATEWAY_VISITOR_SIGNING_KEY` holding the
 *           same value keeps working).
 * Runtime: worker
 * Governing contract: ADR 0237 (generated gateway); ADR 0173 (secrets).
 */

/** How to sign the forwarded facts. */
export interface ForwardedFactsOptions {
  /** The HMAC key the services verify the visitor's address with: one of their edge signing keys. */
  readonly signingKey: string;
}
