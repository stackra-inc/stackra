/**
 * Stackra file contract:
 * Purpose: proves `moveTab` takes a tab out of every host and puts it into the target host at the index, last without
 *          one, clamps an index past either end, starts a missing host empty, and leaves the given layout alone.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3811.
 */
import { moveTab } from "#core/functions/move-tab.function";

const LAYOUT = Object.freeze({ main: ["a", "b"], dock: ["c", "d"] });

describe("moveTab", () => {
  it("moves a tab to the index in another host", () => {
    expect(moveTab(LAYOUT, { tabId: "b", from: "main", to: "dock", index: 1 })).toEqual({
      main: ["a"],
      dock: ["c", "b", "d"],
    });
  });

  it("puts the tab last without an index, and clamps an index past either end", () => {
    expect(moveTab(LAYOUT, { tabId: "a", from: "main", to: "dock" }).dock).toEqual(["c", "d", "a"]);
    expect(moveTab(LAYOUT, { tabId: "a", from: "main", to: "dock", index: 9 }).dock).toEqual([
      "c",
      "d",
      "a",
    ]);
    expect(moveTab(LAYOUT, { tabId: "a", from: "main", to: "dock", index: -3 }).dock).toEqual([
      "a",
      "c",
      "d",
    ]);
  });

  it("starts a host the layout does not hold yet, and leaves the given layout alone", () => {
    const next = moveTab(LAYOUT, { tabId: "c", from: "dock", to: "side" });
    expect(next).toEqual({ main: ["a", "b"], dock: ["d"], side: ["c"] });
    expect(LAYOUT).toEqual({ main: ["a", "b"], dock: ["c", "d"] });
  });
});
