/**
 * Stackra file contract:
 * Purpose: `isOwnSpec(folder, branch, keys)`, whether a spec folder is the PR's own: its key is the branch's first
 *          issue key. Only the own spec must reach Tasked on a ready PR, and only it may change its status freely.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * Whether it is.
 *
 * @param folder - the spec folder's name.
 * @param branch - the branch name.
 * @param keys - the key scheme.
 * @returns true for the branch's own spec.
 * @example
 * isOwnSpec("sta-12-billing", "figentra/sta-12-billing", keys); // true
 */
export function isOwnSpec(folder: string, branch: string, keys: KeyScheme): boolean {
  const key = keys.keys(branch)[0];
  return Boolean(key) && keys.folderKey(folder) === key;
}
