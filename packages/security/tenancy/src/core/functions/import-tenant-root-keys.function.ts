/**
 * Stackra file contract:
 * Purpose: `importTenantRootKeys`, the root key secret's value as a `TenantRootKeyring` (ADR 0188, amendment of
 *          2026-12-08). The value lists one or more versions, `r<version>:<32 bytes, base64url>`, separated by commas
 *          or white space, in any order: the highest version is current and every listed one opens what it wrapped.
 *          A rotation adds the next version (`r2:…,r1:…`); once the sweep has re-wrapped every key, the old one is
 *          dropped.
 * Boundary: pure apart from Web Crypto's `importKey`; each version is imported non-extractable for `wrapKey` and
 *           `unwrapKey` only, and its decoded bytes are zeroed after the import. Every refusal is a `RangeError` that
 *           names the secret and, at most, a version label or an entry's position: never a key, a part of one or the
 *           value. Refused: an unset or blank value, an entry not shaped `r<version>:<base64url>`, a version outside
 *           1 to 9999, the same version twice, and a key that is not exactly 32 bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173 (nobody reads a value).
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";
import { decodeBase64url } from "#core/functions/decode-base64url.function";
import type { TenantRootKey } from "#core/types/tenant-root-key.type";
import type { TenantRootKeyring } from "#core/types/tenant-root-keyring.type";

/** One entry: the version, then the key. Only the shape is checked here; the key's length is checked once decoded. */
const ENTRY = /^r([1-9][0-9]{0,3}):([A-Za-z0-9_-]+)$/u;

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
  const entries = (value ?? "").split(/[\s,]+/u).filter((entry) => entry !== "");
  if (entries.length === 0)
    throw new RangeError(
      `The tenant root key secret ${name} is not set: the secret KeyProvider driver has no root key to wrap tenant data keys with. Create it as r1:<32 random bytes, base64url> and bind it (on Cloudflare Workers, through the Secrets Store)`,
    );
  // every entry is checked before any is imported, so a refusal never leaves half a keyring behind
  const parsed = new Map<
    string,
    { readonly version: number; readonly bytes: Uint8Array<ArrayBuffer> }
  >();
  try {
    for (const [position, entry] of entries.entries()) {
      const match = ENTRY.exec(entry);
      if (match === null)
        throw new RangeError(
          `Entry ${position + 1} of the tenant root key secret ${name} is not r<version>:<base64url>`,
        );
      const label = `r${match[1]}`;
      if (parsed.has(label))
        throw new RangeError(`The tenant root key secret ${name} lists ${label} twice`);
      const bytes = decodeBase64url(match[2] ?? "");
      if (bytes?.length !== TENANT_DATA_KEY_WRAP_FORMAT.keyBytes) {
        bytes?.fill(0);
        throw new RangeError(
          `Root key ${label} of the tenant root key secret ${name} is not ${TENANT_DATA_KEY_WRAP_FORMAT.keyBytes} bytes of base64url`,
        );
      }
      parsed.set(label, { version: Number(match[1]), bytes });
    }
    const imported = await Promise.all(
      [...parsed].map(async ([label, { version, bytes }]): Promise<TenantRootKey> => {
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
    // entries is non-empty and every entry was imported or refused, so a current version exists
    return Object.freeze({ current: current as TenantRootKey, versions });
  } finally {
    // the decoded bytes are dropped once imported (or refused): only the non-extractable keys remain
    for (const { bytes } of parsed.values()) bytes.fill(0);
  }
}
