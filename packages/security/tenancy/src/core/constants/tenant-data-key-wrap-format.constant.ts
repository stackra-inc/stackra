/**
 * Stackra file contract:
 * Purpose: `TENANT_DATA_KEY_WRAP_FORMAT`, the fixed parts of the `secret` KeyProvider driver's wrapped data key
 *          (ADR 0188, amendment of 2026-12-08): the format tag that starts every wrapped form, the AES-GCM nonce and tag
 *          sizes, the raw key size, and the domain string that starts the additional data, so a wrapped form made for
 *          anything else never opens as a tenant data key.
 * Boundary: data only. Changing a value here makes every stored wrapped key unreadable: a new format takes a new tag
 *           (`sk2`) and keeps reading `sk1`.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); NIST SP 800-38D (AES-GCM: a 96-bit nonce, a 128-bit tag).
 */

/** The wrapped data key format of the `secret` driver, version 1. */
export const TENANT_DATA_KEY_WRAP_FORMAT = Object.freeze({
  /** The tag every wrapped form starts with: `sk1.<root>.<nonce>.<ciphertext>`. */
  tag: "sk1",
  /** The AES-GCM nonce, in bytes (96 bits, random per wrap). */
  nonceBytes: 12,
  /** The AES-GCM authentication tag, in bits. */
  tagBits: 128,
  /** A root key and a data key, in bytes (AES-256). */
  keyBytes: 32,
  /** The first field of the additional data: what the wrapped bytes are. */
  domain: "stackra.tenancy.tenant-data-key.v1",
});
