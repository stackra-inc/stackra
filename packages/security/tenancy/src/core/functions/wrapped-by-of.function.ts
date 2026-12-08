/**
 * Stackra file contract:
 * Purpose: `wrappedByOf`, the root version label (`r2`) a `secret`-driver wrapped data key names, read from its
 *          stored form `sk1.<root>.<nonce>.<ciphertext>`, so the driver picks the version that opens it and the
 *          re-wrap sweep finds the keys an older version still holds.
 * Boundary: pure; reads the label only and opens nothing. A form of another driver (a KMS ciphertext) or a malformed
 *           one answers `undefined`.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08).
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";

/** `sk1.r<version>.<nonce>.<ciphertext>`, each part unpadded base64url. */
const FORM = /^([a-z0-9]+)\.(r[1-9][0-9]{0,3})\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;

/**
 * The root label of `wrapped`, or `undefined` when it is not a `secret`-driver form.
 * @example
 * wrappedByOf("sk1.r2.AAAA.BBBB"); // "r2"
 */
export function wrappedByOf(wrapped: string): string | undefined {
  const match = FORM.exec(wrapped);
  return match?.[1] === TENANT_DATA_KEY_WRAP_FORMAT.tag ? match[2] : undefined;
}
