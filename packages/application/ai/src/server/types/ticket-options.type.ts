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
  /** The HMAC SHA-256 key that signs new tickets (and verifies them). */
  readonly key: CryptoKey;

  /** The id of `key`, carried in each ticket so a rotation can still verify the tickets of the key before it. */
  readonly kid?: string | undefined;

  /** Keys still accepted for verifying, by id, during a rotation (never used to sign). */
  readonly previous?: readonly { readonly kid: string; readonly key: CryptoKey }[] | undefined;

  /** Records `nonce` for `ttlSeconds`; false when it was already claimed (`EdgeNonceStore.claim`). */
  readonly claim: (nonce: string, ttlSeconds: number) => Promise<boolean>;
}
