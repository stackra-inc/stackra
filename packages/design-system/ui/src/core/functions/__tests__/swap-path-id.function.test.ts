/**
 * Stackra file contract:
 * Purpose: proves `swapPathId` swaps whole path segments only, keeps the rest of the path, and leaves a path without
 *          the id as it was.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { swapPathId } from "#core/functions/swap-path-id.function";

describe("swapPathId", () => {
  it("swaps the record's segment and keeps the rest", () => {
    expect(swapPathId("/people/p1/edit", "p1", "p2")).toBe("/people/p2/edit");
    expect(swapPathId("/people/p1", "p1", "p2")).toBe("/people/p2");
  });

  it("matches whole segments only", () => {
    expect(swapPathId("/people/p12/edit", "p1", "p2")).toBe("/people/p12/edit");
    expect(swapPathId("/orders", "p1", "p2")).toBe("/orders");
  });
});
