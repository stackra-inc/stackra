/**
 * Stackra file contract:
 * Purpose: proves `dropIndexOf` puts a drop before the first tab, between two tabs and after the last, counts from the
 *          right in right-to-left, and puts a position that is not a number first.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3811.
 */
import { dropIndexOf } from "#core/functions/drop-index-of.function";

const CENTRES = [50, 150, 250];

describe("dropIndexOf", () => {
  it("counts the tabs before the drop, left to right", () => {
    expect(dropIndexOf(CENTRES, 10, false)).toBe(0);
    expect(dropIndexOf(CENTRES, 160, false)).toBe(2);
    expect(dropIndexOf(CENTRES, 400, false)).toBe(3);
  });

  it("counts from the right in right-to-left, where the first tab is the rightmost", () => {
    const rtl = [250, 150, 50];
    expect(dropIndexOf(rtl, 300, true)).toBe(0);
    expect(dropIndexOf(rtl, 100, true)).toBe(2);
    expect(dropIndexOf(rtl, 0, true)).toBe(3);
  });

  it("puts a position that is not a number first", () => {
    expect(dropIndexOf(CENTRES, Number.NaN, false)).toBe(0);
  });
});
