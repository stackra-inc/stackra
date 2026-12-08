/**
 * Stackra file contract:
 * Purpose: `pageSizeMemoryKeyOf()`, the storage key a list's rows-per-page choice is kept under for one person in one
 *          organisation: the scope and the list's key, each encoded, so no two scopes or lists share a key.
 * Boundary: pure; the scope is opaque here (the app decides what it holds).
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: remembered for each
 *          person in each organisation).
 */

/**
 * The storage key of a remembered page size.
 *
 * @param scope - the person and organisation, as the app names them (for example `usr_1.org_7`)
 * @param key - the list's own key (for example `people`)
 * @returns the key, for example `stackra.collection.page-size/usr_1.org_7/people`
 * @example
 * pageSizeMemoryKeyOf("usr_1.org_7", "people"); // "stackra.collection.page-size/usr_1.org_7/people"
 */
export function pageSizeMemoryKeyOf(scope: string, key: string): string {
  // "/" is encoded inside each part, so the two parts can never run into each other.
  return `stackra.collection.page-size/${encodeURIComponent(scope)}/${encodeURIComponent(key)}`;
}
