/**
 * Stackra file contract:
 * Purpose: `ServiceAccountKey`, one key the `ServiceAccounts` port issues: its id, which may be printed, and the key
 *          file, the secret a calling service signs its JWT-profile assertion with (`@stackra/identity`'s
 *          `ZitadelServiceTokensDriver` reads it as JSON: `keyId`, `key`, `userId`).
 * Boundary: a type only. `file` is a secret: it goes straight to `VaultWriter.write`, never to a log, an error or disk.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0173; STA-3586.
 */

/** One issued service account key. */
export interface ServiceAccountKey {
  /** The key's id at the identity provider; not a secret. */
  readonly id: string;

  /** The key file as the token driver reads it (JSON text); a secret. */
  readonly file: string;
}
