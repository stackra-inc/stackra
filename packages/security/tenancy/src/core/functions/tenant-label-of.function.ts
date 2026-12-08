/**
 * Stackra file contract:
 * Purpose: `tenantLabelOf(name, suffix?)`, the scope path label a new tenant's node takes: the name folded to
 *          `a-z`, `0-9` and `_` (at most 40 characters, `tenant` when nothing is left), then `_` and a six-character
 *          suffix, so two tenants with one name never share a path and no retry is needed.
 * Boundary: pure apart from the random suffix, which a test passes. The result is always one valid path label (1 to
 *           63 of `a-z`, `0-9`, `_`), so `ScopeNodeService.add` never refuses it. A name in a script with no Latin
 *           letters (Arabic) folds to `tenant`; the display name keeps the original.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 2); ADR 0327 (decision 3: one path label per node).
 */

/** Crockford's base32 alphabet, lowercase, as public ids use. */
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/** Six random characters of `ALPHABET`. */
function randomSuffix(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => ALPHABET.charAt(byte % 32)).join("");
}

/**
 * The path label of a tenant named `name`.
 *
 * @param name - the tenant's display name.
 * @param suffix - the label's tail; random when absent. Must be 1 to 22 of `a-z`, `0-9`.
 * @throws RangeError when `suffix` is given and is not 1 to 22 of `a-z`, `0-9`.
 * @example
 * tenantLabelOf("Acme Café", "k3f9q2"); // "acme_cafe_k3f9q2"
 */
export function tenantLabelOf(name: string, suffix: string = randomSuffix()): string {
  if (!/^[a-z0-9]{1,22}$/.test(suffix))
    throw new RangeError(`A tenant label suffix is 1 to 22 of a-z and 0-9, got ${suffix}`);
  const stem = name
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "_")
    .replaceAll(/^_+|_+$/g, "")
    .slice(0, 40)
    .replace(/_+$/, "");
  return `${stem === "" ? "tenant" : stem}_${suffix}`;
}
