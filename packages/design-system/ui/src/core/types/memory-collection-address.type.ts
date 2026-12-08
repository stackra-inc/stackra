/**
 * Stackra file contract:
 * Purpose: `MemoryCollectionAddress`, an address bar held in memory: the `CollectionAddress` port plus a history a test
 *          or a demo can walk (Back, Forward, following a link) and read.
 * Boundary: types only; `createMemoryCollectionAddress` makes one.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: tests for share,
 *          reload and Back).
 */
import type { CollectionAddress } from "#contracts/types/collection-address.type";

/** An address bar in memory, with its history. */
export interface MemoryCollectionAddress extends CollectionAddress {
  /** Calls `listener` when Back, Forward or a followed link changes the address; returns the function that stops it. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Goes one entry back, as the browser's Back does; false when there is none. */
  readonly back: () => boolean;
  /** Goes one entry forward; false when there is none. */
  readonly forward: () => boolean;
  /** Follows a link: adds an entry with `query` and tells the listeners, as a navigation does. */
  readonly open: (query: string) => void;
  /** The query strings of the history, oldest first, without `?`. */
  readonly entries: () => readonly string[];
}
