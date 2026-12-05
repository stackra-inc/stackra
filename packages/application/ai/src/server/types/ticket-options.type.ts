/**
 * Stackra file contract:
 * Purpose: `TicketOptions`, how the server signs and redeems sign-in tickets: the HMAC key and the single-use claim.
 * Boundary: a type only. The key is a Web Crypto HMAC `CryptoKey` the host imports from its secret store at start
 *           (no key or secret is read here, ADR 0100 decision 14). `claim` has the shape of `@stackra/app`'s
 *           `EdgeNonceStore.claim` (atomic: of two claims of one nonce exactly one wins), so the host passes that
 *           port's method, bound, instead of a second nonce store.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the sign-in ticket, amendment of 2026-12-05); ADR 0437 (decision 4: the nonce store).
 */

/** How tickets are signed and redeemed once. */
export interface TicketOptions {
  /** The HMAC SHA-256 key that signs and verifies tickets. */
  readonly key: CryptoKey;

  /** Records `nonce` for `ttlSeconds`; false when it was already claimed (`EdgeNonceStore.claim`). */
  readonly claim: (nonce: string, ttlSeconds: number) => Promise<boolean>;
}
