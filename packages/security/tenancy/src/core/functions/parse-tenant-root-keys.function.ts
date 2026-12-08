/**
 * Stackra file contract:
 * Purpose: `parseTenantRootKeys`, the synchronous check of the root key secret's value (ADR 0188, amendment of
 *          2026-12-08): one or more versions `r<version>:<32 bytes, base64url>`, separated by commas or white space.
 *          `importTenantRootKeys` imports what it answers, and the `secret` driver runs it when it is built, so a
 *          malformed secret fails the first resolve, not the first seal.
 * Boundary: pure. Every refusal is a `RangeError` naming the secret and, at most, a version label or an entry's
 *           position, never a key or the value. On a refusal every byte decoded so far is zeroed; on success the caller
 *           owns the bytes and zeroes them (`bytes.fill(0)`) once it has imported or checked them.
 *           Refused: an unset or blank value, an entry not shaped `r<version>:<base64url>`, a version outside 1 to 9999,
 *           the same version twice, and a key that is not exactly 32 bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0173 (nobody reads a value).
 */
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";
import { decodeBase64url } from "#core/functions/decode-base64url.function";
import type { ParsedTenantRootKey } from "#core/types/parsed-tenant-root-key.type";

/** One entry: the version, then the key. Only the shape is checked here; the key's length is checked once decoded. */
const ENTRY = /^r([1-9][0-9]{0,3}):([A-Za-z0-9_-]+)$/u;

/**
 * The versions the root key secret `name` holds, in the order the value lists them.
 *
 * @param value - the secret's value, as the bound `SecretStore` answers it (`undefined` when unset).
 * @param name - the secret's name, for the refusals (`STACKRA_TENANT_ROOT_KEYS`).
 * @throws RangeError when the value is unset or blank, or an entry is malformed, repeated or not 32 bytes.
 * @example
 * const parsed = parseTenantRootKeys("r2:…,r1:…", "STACKRA_TENANT_ROOT_KEYS"); // [{ label: "r2", … }, …]
 * for (const { bytes } of parsed) bytes.fill(0);
 */
export function parseTenantRootKeys(
  value: string | undefined,
  name: string,
): ParsedTenantRootKey[] {
  const entries = (value ?? "").split(/[\s,]+/u).filter((entry) => entry !== "");
  if (entries.length === 0)
    throw new RangeError(
      `The tenant root key secret ${name} is not set: the secret KeyProvider driver has no root key to wrap tenant data keys with. Create it as r1:<32 random bytes, base64url> and bind it (on Cloudflare Workers, through the Secrets Store)`,
    );
  const parsed: ParsedTenantRootKey[] = [];
  try {
    for (const [position, entry] of entries.entries()) {
      const match = ENTRY.exec(entry);
      if (match === null)
        throw new RangeError(
          `Entry ${position + 1} of the tenant root key secret ${name} is not r<version>:<base64url>`,
        );
      const label = `r${match[1]}`;
      if (parsed.some((one) => one.label === label))
        throw new RangeError(`The tenant root key secret ${name} lists ${label} twice`);
      const bytes = decodeBase64url(match[2] ?? "");
      if (bytes?.length !== TENANT_DATA_KEY_WRAP_FORMAT.keyBytes) {
        bytes?.fill(0);
        throw new RangeError(
          `Root key ${label} of the tenant root key secret ${name} is not ${TENANT_DATA_KEY_WRAP_FORMAT.keyBytes} bytes of base64url`,
        );
      }
      parsed.push({ label, version: Number(match[1]), bytes });
    }
  } catch (error) {
    // a refused value leaves no decoded key behind
    for (const { bytes } of parsed) bytes.fill(0);
    throw error;
  }
  return parsed;
}
