/**
 * Stackra file contract:
 * Purpose: proves the shape of a window modal: the centred window until the person expands it, the expanded window
 *          only while the page offers Expand, and the full-screen sheet in a compact viewport whatever was asked; and
 *          the window's size, 80 % of the viewport's width between 960 and 1200 px by 86 % of its height between 640
 *          and 860 px.
 * Boundary: pure functions and data, no DOM.
 * Runtime: node
 * Governing contract: STA-3811 (the Settings window: its size, Expand on big pages, small windows); ADR 0022 (test
 *          placement).
 */
import { MODAL_WINDOW_SIZE } from "#core/constants/modal-window-size.constant";
import { modalWindowShapeOf } from "#core/functions/modal-window-shape-of.function";

describe("modalWindowShapeOf", () => {
  it("is the centred window until the person expands it", () => {
    expect(modalWindowShapeOf({ isCompact: false, isExpanded: false, canExpand: true })).toBe(
      "window",
    );
    expect(modalWindowShapeOf({ isCompact: false, isExpanded: false, canExpand: false })).toBe(
      "window",
    );
  });

  it("fills the screen only while expanded on a page that offers Expand", () => {
    expect(modalWindowShapeOf({ isCompact: false, isExpanded: true, canExpand: true })).toBe(
      "expanded",
    );
    expect(modalWindowShapeOf({ isCompact: false, isExpanded: true, canExpand: false })).toBe(
      "window",
    );
  });

  it("is a full-screen sheet in a compact viewport, expanded or not", () => {
    for (const isExpanded of [false, true])
      expect(modalWindowShapeOf({ isCompact: true, isExpanded, canExpand: true })).toBe("sheet");
  });

  it("sizes the window from 960 to 1200 px wide and 640 to 860 px tall", () => {
    expect(MODAL_WINDOW_SIZE).toEqual({
      width: "clamp(960px, 80vw, 1200px)",
      height: "clamp(640px, 86vh, 860px)",
    });
  });
});
