/**
 * Stackra file contract:
 * Purpose: proves `isSameSort` holds two sorts equal only with the same keys, order and directions.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: ADR 0505 (one data family); ADR 0022 (test placement).
 */
import { isSameSort } from "#core/functions/is-same-sort.function";

const NAME = { column: "name", direction: "ascending" } as const;
const TOTAL = { column: "total", direction: "descending" } as const;

describe("isSameSort", () => {
  it("holds the same keys in the same order and directions equal", () => {
    expect(isSameSort([], [])).toBe(true);
    expect(isSameSort([NAME, TOTAL], [{ ...NAME }, { ...TOTAL }])).toBe(true);
  });

  it("tells a missing key, another order or another direction apart", () => {
    expect(isSameSort([NAME], [])).toBe(false);
    expect(isSameSort([NAME, TOTAL], [TOTAL, NAME])).toBe(false);
    expect(isSameSort([NAME], [{ ...NAME, direction: "descending" }])).toBe(false);
  });
});
