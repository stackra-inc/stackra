/**
 * Stackra file contract:
 * Purpose: `UseCollectionAddressOptions`, what `useCollectionAddress` takes: whether the list keeps its state in the
 *          address, and the address when it is not the nearest `CollectionAdaptersProvider`'s or the browser's.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */
import type { CollectionAddress } from "#contracts/types/collection-address.type";

/** The options of `useCollectionAddress`. */
export interface UseCollectionAddressOptions {
  /** True to keep the search, filters, sort and page in the address; false leaves the address alone. */
  readonly isEnabled: boolean;
  /** The address bar; defaults to the provider's `address`, then the browser's own. */
  readonly address?: CollectionAddress | undefined;
}
