/**
 * Stackra file contract:
 * Purpose: `tenantDataKeyAdditionalData`, the AES-GCM additional data a tenant data key is wrapped and unwrapped with by
 *          the `secret` KeyProvider driver: the format's domain, the tenant, the key id and the root version label. It
 *          does for the `secret` driver what the KMS encryption context does for `kms`: a wrapped key copied to another
 *          tenant's rows, renamed to another key id, or relabelled to another root version fails to unwrap.
 * Boundary: pure. Ids only, joined by a byte (`0x1f`) that none of them can hold, so two different triples never give
 *           the same bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0415 (decision 2, the KMS context it mirrors).
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";

/** The unit separator: no tenant id, key id or root label contains it. */
const SEPARATOR = "\u001F";

/**
 * The additional data of data key `keyId` of `tenantId`, wrapped by root version `root`.
 * @example
 * tenantDataKeyAdditionalData("scp_01j9…", "k1", "r2"); // the UTF-8 bytes of the four fields
 */
export function tenantDataKeyAdditionalData(
  tenantId: string,
  keyId: string,
  root: string,
): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(
    [TENANT_DATA_KEY_WRAP_FORMAT.domain, tenantId, keyId, root].join(SEPARATOR),
  );
}
