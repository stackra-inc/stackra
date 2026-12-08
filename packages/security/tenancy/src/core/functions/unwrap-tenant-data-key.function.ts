/**
 * Stackra file contract:
 * Purpose: `unwrapTenantDataKey`, a stored `secret`-driver wrapped form opened back into the 32 raw bytes of the
 *          tenant data key (ADR 0188, amendment of 2026-12-08): the root version the form names, then AES-256-GCM
 *          `unwrapKey` with the same additional data it was wrapped with.
 * Boundary: pure apart from Web Crypto. Refuses with a `RangeError` that names the key id and the root label only: a
 *           form that is not `sk1`, a root version the keyring no longer holds, and a form that does not authenticate
 *           (tampered, or copied from another tenant, key id or root label). Never echoes the form or a key.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173.
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";
import { decodeBase64url } from "#core/functions/decode-base64url.function";
import { tenantDataKeyAdditionalData } from "#core/functions/tenant-data-key-additional-data.function";
import { wrappedByOf } from "#core/functions/wrapped-by-of.function";
import type { TenantRootKeyring } from "#core/types/tenant-root-keyring.type";

/**
 * The raw bytes of data key `keyId` of `tenantId` from its stored form.
 *
 * @param ring - the root key versions the secret holds now.
 * @param tenantId - the tenant the key belongs to.
 * @param keyId - the key's id (`k1`).
 * @param wrapped - the stored form (`sk1.r1.…`).
 * @throws RangeError when the form is not `sk1`, names a root version `ring` lacks, or does not authenticate.
 * @example
 * const key = await unwrapTenantDataKey(ring, tenantId, "k1", stored.wrapped); // Uint8Array(32)
 */
export async function unwrapTenantDataKey(
  ring: TenantRootKeyring,
  tenantId: string,
  keyId: string,
  wrapped: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const format = TENANT_DATA_KEY_WRAP_FORMAT;
  const label = wrappedByOf(wrapped);
  if (label === undefined)
    throw new RangeError(`Data key ${keyId} is not wrapped by a tenant root key (${format.tag})`);
  const root = ring.versions.get(label);
  if (root === undefined)
    throw new RangeError(
      `Data key ${keyId} is wrapped by root key ${label}, which the tenant root key secret no longer holds`,
    );
  const [, , nonceText = "", bodyText = ""] = wrapped.split(".");
  const nonce = decodeBase64url(nonceText);
  const body = decodeBase64url(bodyText);
  if (nonce?.length !== format.nonceBytes || body === undefined)
    throw new RangeError(`Data key ${keyId} has a malformed wrapped form`);
  let material: CryptoKey;
  try {
    material = await crypto.subtle.unwrapKey(
      "raw",
      body,
      root.key,
      {
        name: "AES-GCM",
        iv: nonce,
        additionalData: tenantDataKeyAdditionalData(tenantId, keyId, label),
        tagLength: format.tagBits,
      },
      { name: "AES-GCM" },
      true,
      ["encrypt", "decrypt"],
    );
  } catch {
    throw new RangeError(
      `Data key ${keyId} does not unwrap under root key ${label} for this tenant: it was changed, or copied from another tenant or key`,
    );
  }
  return new Uint8Array(await crypto.subtle.exportKey("raw", material));
}
