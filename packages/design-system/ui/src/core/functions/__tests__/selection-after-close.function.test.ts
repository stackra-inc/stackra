/**
 * Stackra file contract:
 * Purpose: proves `selectionAfterClose` keeps the selection while the selected tab stays, picks the tab after the one
 *          that left (the one before it when it was last), falls back to the first tab for an unknown one, and is empty
 *          once no tab is left.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3811.
 */
import { selectionAfterClose } from "#core/functions/selection-after-close.function";

const TABS = ["a", "b", "c"].map((id) => ({ id }));

describe("selectionAfterClose", () => {
  it("keeps the selection when another tab leaves", () => {
    expect(selectionAfterClose(TABS, "c", ["a"])).toEqual(["a"]);
  });

  it("selects the tab after the selected one that left, or the one before when it was last", () => {
    expect(selectionAfterClose(TABS, "b", ["b"])).toEqual(["c"]);
    expect(selectionAfterClose(TABS, "c", ["c"])).toEqual(["b"]);
    expect(selectionAfterClose(TABS, "a", [])).toEqual(["b"]);
  });

  it("falls back to the first tab when the tab that left is unknown and nothing open is selected", () => {
    expect(selectionAfterClose(TABS, "z", ["y"])).toEqual(["a"]);
  });

  it("is empty once no tab is left", () => {
    expect(selectionAfterClose([{ id: "a" }], "a", ["a"])).toEqual([]);
  });
});
