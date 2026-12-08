/**
 * Stackra file contract:
 * Purpose: `TenantRootKey`, one version of the root key the `secret` KeyProvider driver wraps tenant data keys with
 *          (ADR 0188, amendment of 2026-12-08): its label (`r2`), its version number and the Web Crypto key, imported
 *          non-extractable for `wrapKey` and `unwrapKey` only.
 * Boundary: a type only. The raw bytes are not part of it: they are dropped once imported, and the `CryptoKey` cannot be
 *           exported, logged as bytes or used to encrypt anything but a key.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173 (nobody reads a value).
 */

/** One root key version. */
export interface TenantRootKey {
  /** The version's label, `r<version>`, written into every key it wraps. */
  readonly label: string;
  /** The version number; the highest one held is current. */
  readonly version: number;
  /** The AES-256 key, non-extractable, usable for `wrapKey` and `unwrapKey` only. */
  readonly key: CryptoKey;
}
