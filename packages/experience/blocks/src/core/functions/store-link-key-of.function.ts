/**
 * Stackra file contract:
 * Purpose: `storeLinkKeyOf(url)`, the key of a `store:<key>` file link: a reference into the product's own storage that
 *          the host resolves (`openFile`), never a URL the widget opens itself.
 * Boundary: pure; the key keeps the wire's characters only (letters, digits, `_`, `.`, `/`, `-`), as the chunk schema
 *           allows; anything else gives no key. The web and native assistant parts both call it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (amendment of 2026-12-05: a `file` may be a `store:<key>` reference); STA-3331.
 */

/** A store link and its key. */
const STORE_LINK = /^store:([\w./-]+)$/;

/**
 * The key a store link names.
 *
 * @param url - a `file` part's URL.
 * @returns the key, or `undefined` for any other link.
 * @example
 * storeLinkKeyOf("store:att/plan.pdf"); // "att/plan.pdf"
 */
export function storeLinkKeyOf(url: string): string | undefined {
  return STORE_LINK.exec(url)?.[1];
}
