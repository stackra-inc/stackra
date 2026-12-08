/**
 * Stackra file contract:
 * Purpose: `collectionAddressStateOf()`, what a list's address should say for an engine state: the search (trimmed),
 *          the filter when it holds a rule, the sort when it differs from the list's own starting sort, and the page
 *          when the rows are numbered pages past the first. Everything else is left out, so a list that has not been
 *          touched keeps a clean address.
 * Boundary: pure; `collectionAddressWith` turns the answer into text and `collectionAddressPatchOf` reads it back.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0505 (one data
 *          family).
 */
import type { CollectionPaging } from "#contracts/enums/collection-paging.enum";
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { CollectionState } from "#contracts/types/collection-state.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";
import { isSameSort } from "#core/functions/is-same-sort.function";

/** True when the rule tree narrows anything: a condition here or in a nested group. */
const hasRules = (filter: CollectionFilter): boolean =>
  filter.conditions.length > 0 || (filter.groups ?? []).some(hasRules);

/**
 * The address part of a state.
 *
 * @param state - the engine's search, filter, sort and page
 * @param options - `baseSort`, the sort the list starts on (left out of the address); `paging`, how it pages (only
 *        numbered pages write a page)
 * @returns the parts to write; a part at its starting value is left out
 * @example
 * collectionAddressStateOf({ search: " ada ", filter: { match: "all", conditions: [] }, sort: [], page: 0 },
 *   { baseSort: [], paging: "page" }); // { search: "ada" }
 */
export function collectionAddressStateOf(
  state: Pick<CollectionState, "search" | "filter" | "sort" | "page">,
  options: { readonly baseSort: readonly SortDescriptor[]; readonly paging: CollectionPaging },
): CollectionAddressState {
  const search = state.search.trim();
  return {
    ...(search === "" ? {} : { search }),
    ...(hasRules(state.filter) ? { filter: state.filter } : {}),
    ...(isSameSort(state.sort, options.baseSort) ? {} : { sort: state.sort }),
    ...(options.paging === "page" && state.page > 0 ? { page: state.page } : {}),
  };
}
