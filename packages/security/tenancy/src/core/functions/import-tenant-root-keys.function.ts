/**
 * Stackra file contract:
 * Purpose: `importTenantRootKeys`, the root key secret's value as a `TenantRootKeyring` (ADR 0188, amendment of
 *          2026-12-08). The value lists one or more versions, `r<version>:<32 bytes, base64url>`, separated by commas
 *          or white space, in any order: the highest version is current and every listed one opens what it wrapped.
 *          A rotation adds the next version (`r2:…,r1:…`); once the sweep has re-wrapped every key, the old one is
 *          dropped.
 * Boundary: pure apart from Web Crypto's `importKey`. The value is checked by `parseTenantRootKeys` (its refusals,
 *           each a `RangeError` naming the secret and never a value); each version is then imported non-extractable for
 *           `wrapKey` and `unwrapKey` only, and its decoded bytes are zeroed after the import.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173 (nobody reads a value).
 */
import { parseTenantRootKeys } from "#core/functions/parse-tenant-root-keys.function";
import type { TenantRootKey } from "#core/types/tenant-root-key.type";
import type { TenantRootKeyring } from "#core/types/tenant-root-keyring.type";

/**
 * The keyring the root key secret `name` holds.
 *
 * @param value - the secret's value, as the bound `SecretStore` answers it (`undefined` when unset).
 * @param name - the secret's name, for the refusals (`STACKRA_TENANT_ROOT_KEYS`).
 * @throws RangeError when the value is unset or blank, or an entry is malformed, repeated or not 32 bytes.
 * @example
 * const ring = await importTenantRootKeys("r2:…,r1:…", "STACKRA_TENANT_ROOT_KEYS");
 * ring.current.label; // "r2"
 */
export async function importTenantRootKeys(
  value: string | undefined,
  name: string,
): Promise<TenantRootKeyring> {
  // the whole value is checked before any version is imported, so a refusal never leaves half a keyring behind
  const parsed = parseTenantRootKeys(value, name);
  try {
    const imported = await Promise.all(
      parsed.map(async ({ label, version, bytes }): Promise<TenantRootKey> => {
        const key = await crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, [
          "wrapKey",
          "unwrapKey",
        ]);
        return Object.freeze({ label, version, key });
      }),
    );
    const versions = new Map(imported.map((root) => [root.label, root]));
    // the highest version is current, whatever order the value lists them in
    let current: TenantRootKey | undefined;
    for (const root of versions.values())
      if (current === undefined || root.version > current.version) current = root;
    // parse refuses an empty value, so a current version exists
    return Object.freeze({ current: current as TenantRootKey, versions });
  } finally {
    // the decoded bytes are dropped once imported: only the non-extractable keys remain
    for (const { bytes } of parsed) bytes.fill(0);
  }
}
