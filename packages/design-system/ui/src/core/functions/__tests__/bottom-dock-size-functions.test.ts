/**
 * Stackra file contract:
 * Purpose: proves the heights of the BottomDock: 220 by default within 120 to 480; a dragged height is held inside the
 *          range in whole pixels and lands on 120, 220 or 360 when it comes within 8 px of one, never on a step outside
 *          the range; Shift with an arrow key moves to the next stop (the lowest height, the steps inside the range,
 *          the highest) and stays put at either end.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3811 (the bottom dock: 220 tall, 120 to 480 by drag, snaps to 120, 220 and 360, arrow keys by
 *          8, Shift by the next step); ADR 0022 (test placement).
 */
import { BOTTOM_DOCK_SIZE } from "#core/constants/bottom-dock-size.constant";
import { nextBottomDockSize } from "#core/functions/next-bottom-dock-size.function";
import { snapBottomDockSize } from "#core/functions/snap-bottom-dock-size.function";

describe("bottom dock heights", () => {
  it("is 220 by default, from 120 to 480, with the steps 120, 220 and 360", () => {
    expect(BOTTOM_DOCK_SIZE.default).toBe(220);
    expect([BOTTOM_DOCK_SIZE.min, BOTTOM_DOCK_SIZE.max]).toEqual([120, 480]);
    expect(BOTTOM_DOCK_SIZE.steps).toEqual([120, 220, 360]);
    expect(BOTTOM_DOCK_SIZE.arrowStep).toBe(8);
  });

  it("holds a dragged height inside the range, in whole pixels", () => {
    expect(snapBottomDockSize(40, 120, 480)).toBe(120);
    expect(snapBottomDockSize(900, 120, 480)).toBe(480);
    expect(snapBottomDockSize(300.4, 120, 480)).toBe(300);
  });

  it("lands on a step within 8 px of it, and leaves any other height where it is", () => {
    expect(snapBottomDockSize(226, 120, 480)).toBe(220);
    expect(snapBottomDockSize(212, 120, 480)).toBe(220);
    expect(snapBottomDockSize(353, 120, 480)).toBe(360);
    expect(snapBottomDockSize(229, 120, 480)).toBe(229);
    expect(snapBottomDockSize(300, 120, 480)).toBe(300);
  });

  it("never snaps to a step outside the range", () => {
    expect(snapBottomDockSize(355, 120, 340)).toBe(340);
    expect(snapBottomDockSize(125, 150, 480)).toBe(150);
  });

  it("moves to the next stop with Shift and an arrow, and stays put at either end", () => {
    expect(nextBottomDockSize(220, 1, 120, 480)).toBe(360);
    expect(nextBottomDockSize(360, 1, 120, 480)).toBe(480);
    expect(nextBottomDockSize(480, 1, 120, 480)).toBe(480);
    expect(nextBottomDockSize(250, -1, 120, 480)).toBe(220);
    expect(nextBottomDockSize(220, -1, 120, 480)).toBe(120);
    expect(nextBottomDockSize(120, -1, 120, 480)).toBe(120);
  });

  it("counts the range's own ends as stops and skips steps outside it", () => {
    expect(nextBottomDockSize(200, 1, 200, 300)).toBe(220);
    expect(nextBottomDockSize(220, 1, 200, 300)).toBe(300);
    expect(nextBottomDockSize(300, -1, 200, 300)).toBe(220);
  });
});
