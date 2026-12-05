/**
 * Stackra file contract:
 * Purpose: `storeLinkKeyOf(url)`, the key of a `store:<key>` file link: a reference into the product's own storage that
 *          the host resolves (`openFile`), never a URL the widget opens itself.
 * Boundary: pure; the key must pass `isStoreKey` (no `..`, no leading slash, no empty segment), so a model's link can
 *           never walk a path-joining driver out of its folder; anything else gives no key. The host's `openFile` still
 *           checks the person may open the file (`FileStore.url` answers only its owner). The web and native assistant
 *           parts both call it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (amendment of 2026-12-05: a `file` may be a `store:<key>` reference); STA-3331.
 */
import { isStoreKey } from "@stackra/ai/contracts";

/** A store link's prefix. */
const PREFIX = "store:";

/**
 * The key a store link names.
 *
 * @param url - a `file` part's URL.
 * @returns the key, or `undefined` for any other link.
 * @example
 * storeLinkKeyOf("store:att/plan.pdf"); // "att/plan.pdf"
 */
export function storeLinkKeyOf(url: string): string | undefined {
  if (!url.startsWith(PREFIX)) return undefined;
  const key = url.slice(PREFIX.length);
  return isStoreKey(key) ? key : undefined;
}
