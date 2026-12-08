/**
 * Stackra file contract:
 * Purpose: proves `collectionAddressPatchOf` takes only what the address holds while a list opens, takes the whole
 *          address afterwards (an absent part goes back to its start), drops sort keys of unknown columns, takes a page
 *          only for numbered pages, and drops the selection (and a cursor list's place) when the query changes.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: share, reload and
 *          Back); ADR 0505 (a new query starts on the first page with nothing selected); ADR 0022 (test placement).
 */
import type { CollectionState } from "#contracts/types/collection-state.type";
import { collectionAddressPatchOf } from "#core/functions/collection-address-patch-of.function";
import { defaultCollectionStateOf } from "#core/functions/default-collection-state-of.function";

const PAID = {
  match: "all",
  conditions: [{ id: "filter:status", field: "status", operator: "equals", value: "paid" }],
} as const;

const BY_NAME = [{ column: "name", direction: "ascending" }] as const;

/** A list on page 3 of `name`-sorted rows with a search, a filter and a selection. */
const CURRENT: CollectionState = {
  ...defaultCollectionStateOf([{ id: "name", label: "Name" }]),
  search: "ada",
  filter: PAID,
  sort: BY_NAME,
  page: 2,
  selection: ["r1"],
};

const OPTIONS = {
  current: CURRENT,
  baseSort: BY_NAME,
  paging: "page",
  columnIds: ["name", "total"],
} as const;

describe("collectionAddressPatchOf", () => {
  it("opening, takes only what the address holds", () => {
    expect(collectionAddressPatchOf({}, { ...OPTIONS, isPartial: true })).toEqual({});
    expect(collectionAddressPatchOf({ page: 4 }, { ...OPTIONS, isPartial: true })).toEqual({
      page: 4,
    });
  });

  it("afterwards, sends every part the address lacks back to its start", () => {
    expect(collectionAddressPatchOf({}, { ...OPTIONS, isPartial: false })).toEqual({
      search: "",
      filter: { match: "all", conditions: [] },
      sort: BY_NAME,
      page: 0,
      selection: [],
      isAllMatchingSelected: false,
      excludedKeys: [],
    });
  });

  it("keeps the selection when only the page moves", () => {
    expect(
      collectionAddressPatchOf(
        { search: "ada", filter: PAID, page: 0 },
        { ...OPTIONS, isPartial: false },
      ),
    ).toEqual({ search: "ada", filter: PAID, sort: BY_NAME, page: 0 });
  });

  it("drops sort keys of columns the list does not have", () => {
    expect(
      collectionAddressPatchOf(
        {
          sort: [
            { column: "gone", direction: "ascending" },
            { column: "total", direction: "descending" },
          ],
        },
        { ...OPTIONS, isPartial: true },
      ).sort,
    ).toEqual([{ column: "total", direction: "descending" }]);
  });

  it("takes no page for a cursor list, and sends it back to its first page on a new query", () => {
    expect(
      collectionAddressPatchOf(
        { search: "grace", page: 5 },
        {
          ...OPTIONS,
          paging: "cursor",
          isPartial: true,
        },
      ),
    ).toEqual({
      search: "grace",
      selection: [],
      isAllMatchingSelected: false,
      excludedKeys: [],
      page: 0,
      cursor: null,
    });
  });

  it("compares filters by their rules, not by how their keys are ordered", () => {
    const reordered = {
      conditions: [{ value: "paid", operator: "equals", field: "status", id: "filter:status" }],
      match: "all",
    } as const;
    expect(
      collectionAddressPatchOf({ filter: reordered }, { ...OPTIONS, isPartial: true }),
    ).toEqual({ filter: reordered });
  });
});
