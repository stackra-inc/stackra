/**
 * Stackra file contract:
 * Purpose: `isStoreKey(key)`, whether a `FileStore` key is well formed: slash-separated segments of letters, digits,
 *          `_` and `-`, with dots only inside a segment; no leading or trailing slash, no empty, `.` or `..` segment.
 * Boundary: pure; every driver checks a key with it before touching storage, and the widget reads a `store:` link only
 *           when it passes, so a path-joining driver can never be walked out of its folder.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28; amendment of 2026-12-05: `store:<key>` links); STA-3331 (review M5).
 */

/** One key segment: a word, optionally with inner dots. */
const SEGMENT = /^[\w-]+(?:\.[\w-]+)*$/u;

/**
 * Whether the key is well formed.
 *
 * @param key - a `FileStore` key.
 * @returns true for a safe key.
 * @example
 * isStoreKey("att/../x"); // false
 */
export function isStoreKey(key: string): boolean {
  return key !== "" && key.split("/").every((segment) => SEGMENT.test(segment));
}
