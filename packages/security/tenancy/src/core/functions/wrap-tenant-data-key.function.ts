/**
 * Stackra file contract:
 * Purpose: `wrapTenantDataKey`, one tenant data key wrapped by a root key version with Web Crypto (ADR 0188, amendment
 *          of 2026-12-08): AES-256-GCM key wrapping (`wrapKey`), a fresh random 96-bit nonce per wrap and the tenant,
 *          key id and root label as additional data. The answer is the stored form `sk1.<root>.<nonce>.<ciphertext>`.
 * Boundary: pure apart from Web Crypto. AES-GCM rather than AES-KW (RFC 3394) because AES-KW takes no additional data,
 *           and the additional data is what binds a wrapped key to its tenant and id. A random nonce is safe here: a
 *           root version wraps one key per tenant mint and re-wrap, far below the 2^32 wraps NIST allows per key. The
 *           data key is imported extractable only for the wrap and never leaves this function except wrapped; the
 *           caller keeps its own copy.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); NIST SP 800-38D (section 8.3, nonce uniqueness).
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";
import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { tenantDataKeyAdditionalData } from "#core/functions/tenant-data-key-additional-data.function";
import type { TenantRootKey } from "#core/types/tenant-root-key.type";

/**
 * The stored form of data key `keyId` of `tenantId`, wrapped by `root`.
 *
 * @param root - the root key version that wraps it (the keyring's current one).
 * @param tenantId - the tenant the key belongs to.
 * @param keyId - the key's id (`k1`).
 * @param key - the 32 raw bytes of the data key.
 * @throws RangeError when the key is not 32 bytes.
 * @example
 * const wrapped = await wrapTenantDataKey(ring.current, tenantId, "k1", key); // "sk1.r1.…"
 */
export async function wrapTenantDataKey(
  root: TenantRootKey,
  tenantId: string,
  keyId: string,
  key: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const format = TENANT_DATA_KEY_WRAP_FORMAT;
  if (key.length !== format.keyBytes)
    throw new RangeError(`A tenant data key is ${format.keyBytes} bytes`);
  const nonce = crypto.getRandomValues(new Uint8Array(format.nonceBytes));
  const material = await crypto.subtle.importKey("raw", key, { name: "AES-GCM" }, true, [
    "encrypt",
    "decrypt",
  ]);
  const wrapped = await crypto.subtle.wrapKey("raw", material, root.key, {
    name: "AES-GCM",
    iv: nonce,
    additionalData: tenantDataKeyAdditionalData(tenantId, keyId, root.label),
    tagLength: format.tagBits,
  });
  return [
    format.tag,
    root.label,
    encodeBase64url(nonce),
    encodeBase64url(new Uint8Array(wrapped)),
  ].join(".");
}
