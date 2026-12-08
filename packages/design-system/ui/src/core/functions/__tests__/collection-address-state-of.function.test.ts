/**
 * Stackra file contract:
 * Purpose: proves `collectionAddressStateOf` keeps an untouched list's address clean: a trimmed search, a filter only
 *          when it holds a rule, the sort only when it differs from the list's starting sort ("no sort" too), and a
 *          page only past the first of numbered pages.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0022 (test
 *          placement).
 */
import { collectionAddressStateOf } from "#core/functions/collection-address-state-of.function";

const BY_NAME = [{ column: "name", direction: "ascending" }] as const;

const START = {
  search: "",
  filter: { match: "all", conditions: [] },
  sort: BY_NAME,
  page: 0,
} as const;

describe("collectionAddressStateOf", () => {
  it("says nothing for a list as it started", () => {
    expect(collectionAddressStateOf(START, { baseSort: BY_NAME, paging: "page" })).toEqual({});
  });

  it("trims the search and leaves out a blank one", () => {
    expect(
      collectionAddressStateOf(
        { ...START, search: "  ada " },
        { baseSort: BY_NAME, paging: "page" },
      ),
    ).toEqual({ search: "ada" });
    expect(
      collectionAddressStateOf({ ...START, search: "   " }, { baseSort: BY_NAME, paging: "page" }),
    ).toEqual({});
  });

  it("writes a filter only when a rule narrows, nested ones included", () => {
    const nested = {
      match: "all",
      conditions: [],
      groups: [
        { match: "any", conditions: [{ id: "c", field: "x", operator: "is_empty", value: "" }] },
      ],
    } as const;
    expect(
      collectionAddressStateOf({ ...START, filter: nested }, { baseSort: BY_NAME, paging: "page" }),
    ).toEqual({ filter: nested });
    expect(
      collectionAddressStateOf(
        { ...START, filter: { match: "any", conditions: [], groups: [] } },
        { baseSort: BY_NAME, paging: "page" },
      ),
    ).toEqual({});
  });

  it("writes the sort when it differs from the start, and an empty one when the start had one", () => {
    expect(
      collectionAddressStateOf({ ...START, sort: [] }, { baseSort: BY_NAME, paging: "page" }),
    ).toEqual({ sort: [] });
    expect(
      collectionAddressStateOf({ ...START, sort: [] }, { baseSort: [], paging: "page" }),
    ).toEqual({});
  });

  it("writes the page only past the first of numbered pages", () => {
    expect(
      collectionAddressStateOf({ ...START, page: 2 }, { baseSort: BY_NAME, paging: "page" }),
    ).toEqual({ page: 2 });
    expect(
      collectionAddressStateOf({ ...START, page: 2 }, { baseSort: BY_NAME, paging: "cursor" }),
    ).toEqual({});
  });
});
