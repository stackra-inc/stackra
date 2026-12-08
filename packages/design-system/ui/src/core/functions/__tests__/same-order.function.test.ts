/**
 * Stackra file contract:
 * Purpose: proves `sameOrder` is true only for the same ids in the same order, and false with nothing to compare.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { sameOrder } from "#core/functions/same-order.function";

describe("sameOrder", () => {
  it("is true for the same ids in the same order", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameOrder([], [])).toBe(true);
  });

  it("is false for another order, another length or nothing held", () => {
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameOrder(["a", "b"], ["a"])).toBe(false);
    expect(sameOrder(undefined, [])).toBe(false);
  });
});
