/**
 * Stackra file contract:
 * Purpose: `CollectionMemoryStorage`, the storage port of what a list remembers for one person (the rows per page): a
 *          synchronous text store by key, the shape of the Web Storage API, so `window.localStorage`,
 *          `window.sessionStorage` or an app's own synced store fit as they are.
 * Boundary: types only. The default driver is `LOCAL_COLLECTION_MEMORY_STORAGE` (the browser's local storage, guarded);
 *           a driver that throws only loses the convenience, the list still works for the visit.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: storage injected
 *          through an adapter); ADR 0505 (one data family).
 */

/** A synchronous text store by key. */
export interface CollectionMemoryStorage {
  /** The text kept under `key`, or `null` when there is none. */
  readonly getItem: (key: string) => string | null;
  /** Keeps `value` under `key`. */
  readonly setItem: (key: string, value: string) => void;
}
