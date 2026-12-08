/**
 * Stackra file contract:
 * Purpose: `CollectionAddressState`, what a list's part of an address says: the quick search (`q`), the filter
 *          (`f.<column>` for quick filters, `filter` for any other rule tree), the sort (`sort=<column>.asc`) and the
 *          page (`page`, from 2). Each part is left out when the address holds none of it.
 * Boundary: types only; `collectionAddressOf` reads it from a query string and `collectionAddressWith` writes it into
 *           one. A part that is left out is not "empty": the list decides what an absent part means.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the address format
 *          `?q=…&f.<id>=…&sort=name.asc&page=2`); ADR 0505 (one data family).
 */
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";

/** A list's state as an address carries it. */
export interface CollectionAddressState {
  /** The quick search; left out when the address has no `q`. */
  readonly search?: string | undefined;
  /** The filter; left out when the address has no `f.<column>` and no `filter`. */
  readonly filter?: CollectionFilter | undefined;
  /** The sort keys, most significant first; left out without `sort`, empty for `sort=` (no sort at all). */
  readonly sort?: readonly SortDescriptor[] | undefined;
  /** The page shown, from 0; left out for the first page. */
  readonly page?: number | undefined;
}
