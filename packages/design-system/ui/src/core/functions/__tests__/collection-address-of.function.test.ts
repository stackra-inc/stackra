/**
 * Stackra file contract:
 * Purpose: proves `collectionAddressOf` reads the documented address (`?q=…&f.<id>=…&sort=name.asc&page=2`) into a
 *          list's parts, leaves out what the address does not say, and drops what is malformed instead of trusting it.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08); ADR 0022 (test
 *          placement).
 */
import { collectionAddressOf } from "#core/functions/collection-address-of.function";

describe("collectionAddressOf", () => {
  it("reads the documented format, with or without the leading ?", () => {
    const expected = {
      search: "ada",
      filter: {
        match: "all",
        conditions: [{ id: "filter:status", field: "status", operator: "equals", value: "paid" }],
      },
      sort: [{ column: "name", direction: "ascending" }],
      page: 1,
    };
    expect(collectionAddressOf("?q=ada&f.status=paid&sort=name.asc&page=2")).toEqual(expected);
    expect(collectionAddressOf("q=ada&f.status=paid&sort=name.asc&page=2")).toEqual(expected);
  });

  it("leaves out every part the address does not say, and ignores the app's own keys", () => {
    expect(collectionAddressOf("tab=people&lang=ar")).toEqual({});
  });

  it("reads `sort=` as no sort, and a sort with no good key as nothing said", () => {
    expect(collectionAddressOf("sort=")).toEqual({ sort: [] });
    expect(collectionAddressOf("sort=name&sort=.asc&sort=total.up")).toEqual({});
  });

  it("keeps the good sort keys, each column once, most significant first", () => {
    expect(collectionAddressOf("sort=total.desc&sort=bad&sort=total.asc&sort=a.b.asc")).toEqual({
      sort: [
        { column: "total", direction: "descending" },
        { column: "a.b", direction: "ascending" },
      ],
    });
  });

  it("takes a page only as a whole number above 1", () => {
    for (const page of ["1", "0", "-2", "2.5", "x", ""])
      expect(collectionAddressOf(`page=${page}`)).toEqual({});
    expect(collectionAddressOf("page=3")).toEqual({ page: 2 });
  });

  it("keeps list operators as lists and every other operator as text, one condition per column", () => {
    expect(
      collectionAddressOf(
        "f.team.in=t1&f.team.in=t2&f.team=dup&f.total.between=5&f.total.between=",
      ),
    ).toEqual({
      filter: {
        match: "all",
        conditions: [
          { id: "filter:team", field: "team", operator: "in", value: ["t1", "t2"] },
          { id: "filter:total", field: "total", operator: "between", value: ["5", ""] },
        ],
      },
    });
  });

  it("prefers a whole `filter` rule tree, and drops one that is not a rule tree", () => {
    const tree = {
      match: "any",
      conditions: [{ id: "c", field: "x", operator: "less", value: "3" }],
    };
    expect(collectionAddressOf(`filter=${encodeURIComponent(JSON.stringify(tree))}&f.y=1`)).toEqual(
      {
        filter: tree,
      },
    );
    expect(collectionAddressOf("filter=%7Bbad&f.y=1")).toEqual({});
    expect(
      collectionAddressOf(
        `filter=${encodeURIComponent('{"match":"all","conditions":[{"id":"c","field":"x","operator":"drop","value":"1"}]}')}`,
      ),
    ).toEqual({});
  });
});
