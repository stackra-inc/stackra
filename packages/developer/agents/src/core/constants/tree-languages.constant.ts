/**
 * Stackra file contract:
 * Purpose: `TREE_LANGUAGES`, the fence languages of a folder tree (`text`, `tree`).
 * Boundary: a frozen set.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Lower-cased fence languages. */
export const TREE_LANGUAGES: ReadonlySet<string> = new Set(["text", "tree"]);
