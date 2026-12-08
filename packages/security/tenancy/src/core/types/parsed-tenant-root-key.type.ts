/**
 * Stackra file contract:
 * Purpose: `ParsedTenantRootKey`, one root key version as `parseTenantRootKeys` reads it from the secret's value,
 *          before Web Crypto imports it: its label, its version number and its 32 decoded bytes.
 * Boundary: a type only. The bytes are key material: the caller imports them and zeroes them at once, and never logs,
 *           returns or keeps them.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173.
 */

/** One parsed root key version. */
export interface ParsedTenantRootKey {
  /** The label, `r<version>`. */
  readonly label: string;
  /** The version number. */
  readonly version: number;
  /** The 32 raw bytes; zeroed by the caller once used. */
  readonly bytes: Uint8Array<ArrayBuffer>;
}
