/**
 * Stackra file contract:
 * Purpose: `CollectionAddressBinding`, what `useCollectionAddress` answers: whether this list owns the address bar.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the first table on a
 *          page owns the address; other tables keep their state in memory).
 */

/** A list's hold on the address bar. */
export interface CollectionAddressBinding {
  /** True while this list owns the address; false when it is off or another list on the page owns it. */
  readonly isOwner: boolean;
}
