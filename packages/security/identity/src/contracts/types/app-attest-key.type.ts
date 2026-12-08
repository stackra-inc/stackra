/**
 * Stackra file contract:
 * Purpose: `AppAttestKey`, one attested App Attest key as `AppAttestKeys` keeps it: its id, its public key (DER
 *          SubjectPublicKeyInfo, base64), the last assertion counter, the App Attest environment and when it was
 *          last used.
 * Boundary: a type only. Public key material only; nothing personal. A key unused for a long time may be dropped (the
 *           app makes a new one).
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */

/** One attested key. */
export interface AppAttestKey {
  /** The key id App Attest names (base64 of the public key's SHA-256). */
  readonly keyId: string;

  /** The DER SubjectPublicKeyInfo, base64. */
  readonly publicKeyInfo: string;

  /** The last assertion's counter; a new assertion must be above it. */
  readonly counter: number;

  /** `production` (store and TestFlight builds) or `development`. */
  readonly environment: "production" | "development";

  /** When the key was attested or last asserted. */
  readonly lastUsedAt: Date;
}
