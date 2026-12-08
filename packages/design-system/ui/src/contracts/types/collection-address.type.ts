/**
 * Stackra file contract:
 * Purpose: `CollectionAddress`, the router port of the data family: how a list reads the query string of the address
 *          bar, writes it back (replacing the history entry or adding one) and hears it change, so a list can keep its
 *          search, filters, sort and page in the address without knowing the app's router.
 * Boundary: types only. The browser driver is `WINDOW_COLLECTION_ADDRESS`; `createMemoryCollectionAddress` serves tests
 *           and demos; an app with a router writes its own over the router's location and navigate.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the library takes a
 *          read and a write function, never one router); ADR 0505 (one data family).
 */

/** The address bar a list keeps its state in. */
export interface CollectionAddress {
  /** The query string of the address now, with or without its leading `?`. */
  readonly read: () => string;
  /**
   * Writes the query string (without `?`), keeping the path and the hash. `replace` true replaces the history entry
   * (typing a search); false adds one, so Back undoes the change (a filter, a sort, a page).
   */
  readonly write: (query: string, options: { readonly replace: boolean }) => void;
  /**
   * Calls `listener` when the address changes from outside the list (Back, Forward, a link) and returns the function
   * that stops it. Left out, the list reads the address again whenever it renders.
   */
  readonly subscribe?: ((listener: () => void) => () => void) | undefined;
}
