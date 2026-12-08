/**
 * Stackra file contract:
 * Purpose: proves `pagerPositionOf` gives a record's place from 1, the total and both neighbours, leaves the missing
 *          neighbour out at each end, and answers null for a record the list does not show, no list and no record.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { pagerPositionOf } from "#core/functions/pager-position-of.function";

const IDS = ["a", "b", "c", "d", "e", "f", "g"];

describe("pagerPositionOf", () => {
  it("places a record in the middle with both neighbours", () => {
    expect(pagerPositionOf(IDS, "e")).toEqual({
      index: 5,
      total: 7,
      previousId: "d",
      nextId: "f",
    });
  });

  it("leaves out the missing neighbour at each end", () => {
    expect(pagerPositionOf(IDS, "a")).toEqual({
      index: 1,
      total: 7,
      previousId: undefined,
      nextId: "b",
    });
    expect(pagerPositionOf(IDS, "g")).toEqual({
      index: 7,
      total: 7,
      previousId: "f",
      nextId: undefined,
    });
  });

  it("answers null outside the view, without a list and without a record", () => {
    expect(pagerPositionOf(IDS, "z")).toBeNull();
    expect(pagerPositionOf(undefined, "a")).toBeNull();
    expect(pagerPositionOf(IDS, null)).toBeNull();
    expect(pagerPositionOf(IDS, undefined)).toBeNull();
  });
});
