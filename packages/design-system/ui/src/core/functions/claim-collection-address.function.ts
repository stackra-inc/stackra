/**
 * Stackra file contract:
 * Purpose: `claimCollectionAddress()`, which list on the page owns the address bar: the first to claim it, until it
 *          lets go. Every other list keeps its search, filters, sort and page in memory.
 * Boundary: module state shared by every list in the page (there is one address bar); a claim by the owner again is
 *           granted again, so a remount under React's strict mode keeps it.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the first table on a
 *          page owns the address).
 */

/** The list that owns the address now, or null. */
let owner: symbol | null = null;

/**
 * Claims the address for `token`.
 *
 * @param token - the list's own token, the same on every call
 * @returns the function that lets the address go, or null when another list owns it
 * @example
 * const release = claimCollectionAddress(token);
 * if (release) { … write the address … ; release(); }
 */
export function claimCollectionAddress(token: symbol): (() => void) | null {
  if (owner !== null && owner !== token) return null;
  owner = token;
  return () => {
    if (owner === token) owner = null;
  };
}
