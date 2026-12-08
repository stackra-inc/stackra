/**
 * Stackra file contract:
 * Purpose: proves `collectionAddressWith` writes a list's part of an address in the documented format after the app's
 *          own keys, and that `collectionAddressOf` reads back exactly what it wrote (the round trip a shared link and
 *          Back rely on): the search, quick filters of every value shape, any other rule tree as JSON, a multi-key
 *          sort, "no sort", and the page.
 * Boundary: pure functions; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the address format
 *          `?q=…&f.<id>=…&sort=name.asc&page=2`); ADR 0022 (test placement).
 */
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { RuleCondition } from "#contracts/types/rule-condition.type";
import { collectionAddressOf } from "#core/functions/collection-address-of.function";
import { collectionAddressWith } from "#core/functions/collection-address-with.function";

/** A quick filter condition, as `FilterBar` writes one. */
const quick = (
  field: string,
  operator: RuleCondition["operator"],
  value: RuleCondition["value"],
): RuleCondition => ({ id: `filter:${field}`, field, operator, value });

describe("collectionAddressWith", () => {
  it("writes the documented format after the app's own keys, replacing the list's old ones", () => {
    expect(
      collectionAddressWith("tab=2&q=old&f.city=Doha&page=4", {
        search: "ada lovelace",
        filter: { match: "all", conditions: [quick("status", "equals", "paid")] },
        sort: [{ column: "name", direction: "ascending" }],
        page: 1,
      }),
    ).toBe("tab=2&q=ada+lovelace&f.status=paid&sort=name.asc&page=2");
  });

  it("removes every part it is not given, and keeps a leading ? out", () => {
    expect(collectionAddressWith("?q=old&sort=name.asc&page=3&lang=ar", {})).toBe("lang=ar");
  });

  it("names the operator after the column, unless it is equals on a column whose name does not end like one", () => {
    expect(
      collectionAddressWith("", {
        filter: {
          match: "all",
          conditions: [
            quick("team", "in", ["t1", "t2"]),
            quick("kind.in", "equals", "x"),
            quick("name", "contains", "al"),
          ],
        },
      }),
    ).toBe("f.team.in=t1&f.team.in=t2&f.kind.in.equals=x&f.name.contains=al");
  });

  it("writes any other rule tree whole, as JSON in one fixed shape", () => {
    const written = collectionAddressWith("", {
      filter: {
        conditions: [{ value: "10", operator: "greater", field: "total", id: "c1" }],
        match: "any",
      },
    });
    expect(new URLSearchParams(written).get("filter")).toBe(
      '{"match":"any","conditions":[{"id":"c1","field":"total","operator":"greater","value":"10"}]}',
    );
  });

  it("writes `sort=` for no sort at all, and no page for the first", () => {
    expect(collectionAddressWith("", { sort: [], page: 0 })).toBe("sort=");
  });
});

describe("collectionAddressOf after collectionAddressWith", () => {
  const STATES: readonly CollectionAddressState[] = [
    {},
    { search: "ada" },
    { search: "a&b=c d" },
    {
      filter: {
        match: "all",
        conditions: [
          quick("status", "equals", "paid"),
          quick("team", "in", ["t1", "t2"]),
          quick("total", "between", ["10", ""]),
          quick("archived", "is_true", ""),
          quick("name", "contains", "al"),
          quick("kind.in", "equals", "x"),
          quick("note", "equals", "50% & more"),
        ],
      },
    },
    {
      filter: {
        match: "any",
        conditions: [{ id: "c1", field: "total", operator: "greater", value: "10" }],
        groups: [
          {
            match: "all",
            conditions: [{ id: "c2", field: "city", operator: "in", value: ["Doha", "Dubai"] }],
          },
        ],
      },
    },
    // Two conditions on one column cannot be quick filters (their ids would clash): they go whole.
    {
      filter: {
        match: "all",
        conditions: [
          { id: "low", field: "total", operator: "greater", value: "10" },
          { id: "high", field: "total", operator: "less", value: "99" },
        ],
      },
    },
    { sort: [] },
    {
      sort: [
        { column: "total", direction: "descending" },
        { column: "name", direction: "ascending" },
      ],
    },
    { page: 4 },
    {
      search: "x",
      filter: { match: "all", conditions: [quick("status", "equals", "paid")] },
      sort: [{ column: "total", direction: "descending" }],
      page: 1,
    },
  ];

  it("reads back exactly what was written, for every shape", () => {
    for (const state of STATES)
      expect(collectionAddressOf(collectionAddressWith("keep=1", state))).toEqual(state);
  });
});
