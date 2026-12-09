/**
 * Stackra file contract:
 * Purpose: `GeneratedSecret`, what one generator makes (STA-4008): the secret value, and for a key pair the public
 *          half that goes beside it, so the private and the public halves are made together and can never mismatch.
 * Boundary: type only. `value` is a secret: the caller writes it straight to the vault and drops it, never logs it.
 *           `publicKey` is public by design (a verifier key); the caller may store and print it.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: key pairs); ADR 0173; STA-4008.
 */

/** One made value and, for a key pair, its public half. */
export interface GeneratedSecret {
  /** The secret value, as its reader parses it. */
  readonly value: string;
  /** The public half of a key pair (base64url), stored as `<NAME>_PUBLIC_KEY`; absent for every other format. */
  readonly publicKey?: string;
}
