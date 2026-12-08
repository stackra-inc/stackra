/**
 * Stackra file contract:
 * Purpose: proves `collectionFilterOf` copies a rule tree in one fixed shape (so the same filter always writes the same
 *          text) and refuses anything that is not one: an unknown operator, a value that is neither text nor texts, a
 *          malformed group, or nesting deeper than eight.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: ADR 0505 (one filter model); STA-3146 (owner plan "Tanel UI: components and patterns", S5,
 *          2026-12-08); ADR 0022 (test placement).
 */
import { collectionFilterOf } from "#core/functions/collection-filter-of.function";

/** A group nested `depth` times under the root. */
function nested(depth: number): unknown {
  let group: unknown = { match: "all", conditions: [] };
  for (let level = 0; level < depth; level++)
    group = { match: "all", conditions: [], groups: [group] };
  return group;
}

describe("collectionFilterOf", () => {
  it("copies a rule tree in one fixed key order", () => {
    const copy = collectionFilterOf({
      groups: [
        { conditions: [{ value: ["a", "b"], operator: "in", field: "x", id: "c2" }], match: "any" },
      ],
      id: "root",
      conditions: [{ value: "1", operator: "greater", field: "n", id: "c1" }],
      match: "all",
    });
    expect(JSON.stringify(copy)).toBe(
      '{"match":"all","conditions":[{"id":"c1","field":"n","operator":"greater","value":"1"}],"id":"root",' +
        '"groups":[{"match":"any","conditions":[{"id":"c2","field":"x","operator":"in","value":["a","b"]}]}]}',
    );
  });

  it("refuses what is not a rule tree", () => {
    const refused = [
      null,
      "all",
      [],
      { match: "some", conditions: [] },
      { match: "all" },
      { match: "all", conditions: [{ id: "c", field: "x", operator: "like", value: "1" }] },
      { match: "all", conditions: [{ id: "c", field: "x", operator: "equals", value: 1 }] },
      { match: "all", conditions: [{ id: "c", field: "x", operator: "in", value: ["a", 2] }] },
      { match: "all", conditions: [], groups: {} },
      { match: "all", conditions: [], id: 7 },
      { match: "all", conditions: [], groups: [{ match: "nope", conditions: [] }] },
    ];
    for (const value of refused) expect(collectionFilterOf(value)).toBeUndefined();
  });

  it("walks eight levels of groups and refuses a ninth", () => {
    expect(collectionFilterOf(nested(8))).toBeDefined();
    expect(collectionFilterOf(nested(9))).toBeUndefined();
  });
});
