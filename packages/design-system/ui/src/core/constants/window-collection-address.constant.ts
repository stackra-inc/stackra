/**
 * Stackra file contract:
 * Purpose: `WINDOW_COLLECTION_ADDRESS`, the browser driver of the `CollectionAddress` port: it reads
 *          `window.location.search`, writes with `history.replaceState` (the entry's own state kept) or
 *          `history.pushState`, and hears Back and Forward through `popstate`.
 * Boundary: never throws: without a window (a server render) it reads an empty query and writes nothing, and a history
 *           that refuses (a sandboxed frame) leaves the list's state in memory. It bypasses an app router's own
 *           history; an app with a router passes its own `CollectionAddress` instead.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: a default adapter
 *          over the browser, the router injected otherwise); ADR 0505 (one data family).
 */
import type { CollectionAddress } from "#contracts/types/collection-address.type";

/** True where a browser window exists. */
const hasWindow = (): boolean => typeof window !== "undefined";

/** The browser's own address bar. */
export const WINDOW_COLLECTION_ADDRESS: CollectionAddress = Object.freeze({
  read: () => (hasWindow() ? window.location.search : ""),
  write: (query: string, { replace }: { readonly replace: boolean }) => {
    if (!hasWindow()) return;
    const { pathname, hash } = window.location;
    const url = `${pathname}${query === "" ? "" : `?${query}`}${hash}`;
    try {
      // A new entry starts with no state of its own; a replaced one keeps what the app's router put there.
      if (replace) window.history.replaceState(window.history.state, "", url);
      else window.history.pushState(null, "", url);
    } catch {
      // A history that refuses only loses the shareable address: the list keeps its state for the visit.
    }
  },
  subscribe: (listener: () => void) => {
    if (!hasWindow()) return () => {};
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  },
});
