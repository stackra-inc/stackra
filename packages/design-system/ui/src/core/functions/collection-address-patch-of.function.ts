/**
 * Stackra file contract:
 * Purpose: `collectionAddressPatchOf()`, the engine change an address asks for. Opening a list (`isPartial`), only what
 *          the address holds is taken, so a shared link's filter lands on the list as it opens. Afterwards (Back,
 *          Forward, a link) the address is the whole truth: a part it lacks goes back to its start (no search, no
 *          filter, the starting sort, the first page). A changed search, filter or sort drops the selection and, for
 *          a cursor or endless list, goes back to the first page, as the engine's own setters do.
 * Boundary: pure. Sort keys naming a column the list does not have are dropped; a page is only taken for numbered pages.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: a filtered list
 *          shareable as a link, Back undoes a filter); ADR 0505 (one data family: a new query starts on the first page
 *          with nothing selected).
 */
import type { CollectionPaging } from "#contracts/enums/collection-paging.enum";
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { CollectionState } from "#contracts/types/collection-state.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";
import { collectionFilterOf } from "#core/functions/collection-filter-of.function";
import { isSameSort } from "#core/functions/is-same-sort.function";

/** No rule at all: the filter a list starts on. */
const NO_FILTER: CollectionFilter = Object.freeze({ match: "all", conditions: [] });

/** The same filter written the same way, so two equal trees compare equal whatever their key order. */
const textOf = (filter: CollectionFilter): string =>
  JSON.stringify(collectionFilterOf(filter) ?? filter);

/**
 * The engine patch of an address.
 *
 * @param address - what the address says (`collectionAddressOf`)
 * @param options - `current`, the engine's state now; `baseSort`, the list's starting sort; `paging`, how it pages;
 *        `columnIds`, the columns it has; `isPartial`, true while the list opens (only what the address holds)
 * @returns the slices to merge into the engine's state; empty when there is nothing to take
 * @example
 * collectionAddressPatchOf({}, { current, baseSort: [], paging: "page", columnIds: ["name"], isPartial: false });
 * // { search: "", filter: { match: "all", conditions: [] }, sort: [], page: 0, … }
 */
export function collectionAddressPatchOf(
  address: CollectionAddressState,
  options: {
    readonly current: CollectionState;
    readonly baseSort: readonly SortDescriptor[];
    readonly paging: CollectionPaging;
    readonly columnIds: readonly string[];
    readonly isPartial: boolean;
  },
): Partial<CollectionState> {
  const { current, baseSort, paging, columnIds, isPartial } = options;
  const search = address.search !== undefined || !isPartial ? (address.search ?? "") : undefined;
  const filter =
    address.filter !== undefined || !isPartial ? (address.filter ?? NO_FILTER) : undefined;
  const sort =
    address.sort !== undefined
      ? address.sort.filter((key) => columnIds.includes(key.column))
      : isPartial
        ? undefined
        : baseSort;
  const page =
    paging === "page" && (address.page !== undefined || !isPartial)
      ? (address.page ?? 0)
      : undefined;
  const isNewQuery =
    (search !== undefined && search !== current.search) ||
    (filter !== undefined && textOf(filter) !== textOf(current.filter)) ||
    (sort !== undefined && !isSameSort(sort, current.sort));
  return {
    ...(search === undefined ? {} : { search }),
    ...(filter === undefined ? {} : { filter }),
    ...(sort === undefined ? {} : { sort }),
    ...(page === undefined ? {} : { page }),
    ...(isNewQuery
      ? {
          selection: [],
          isAllMatchingSelected: false,
          excludedKeys: [],
          // Numbered pages take the address's page; a cursor or endless list starts over.
          ...(paging === "page" ? {} : { page: 0, cursor: null }),
        }
      : {}),
  };
}
