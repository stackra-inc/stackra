/**
 * Stackra file contract:
 * Purpose: proves the sizes of the shared Splitter: a size is held inside its range in whole pixels and lands on the
 *          nearest snap step within the snap distance, never on a step outside the range (a drawer's step the window
 *          cannot hold); Shift with an arrow key moves to the next stop (the smallest size, the steps inside the range,
 *          the largest) in either direction, whatever order the steps come in, and stays put at either end; and each
 *          zone snaps to its own shell steps.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3811 (every edge between zones snaps to the shell steps; Shift moves a handle to the next
 *          step); STA-3051 (a drawer snaps within 40 px); ADR 0022 (test placement).
 */
import { BOTTOM_DOCK_SIZE } from "#core/constants/bottom-dock-size.constant";
import { RESIZE_STEPS } from "#core/constants/resize-steps.constant";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";
import { nextSplitterStop } from "#core/functions/next-splitter-stop.function";
import { snapSplitterValue } from "#core/functions/snap-splitter-value.function";

/** The sidebar's shell steps. */
const SIDEBAR = RESIZE_STEPS.sidebar;

describe("splitter sizes", () => {
  it("snaps each zone to its own shell steps", () => {
    expect(RESIZE_STEPS.sidebar).toEqual([200, 280, 360, 480]);
    expect(RESIZE_STEPS.sidePanel).toEqual([300, 380, 480, 600]);
    expect(RESIZE_STEPS.splitView).toEqual([360, 440, 560]);
    expect(RESIZE_STEPS.drawer).toEqual([400, 640, 960]);
    expect(BOTTOM_DOCK_SIZE.steps).toEqual([120, 220, 360]);
  });

  it("holds a size inside the range, in whole pixels", () => {
    expect(snapSplitterValue(40, 120, 480, [], 8)).toBe(120);
    expect(snapSplitterValue(900, 120, 480, [], 8)).toBe(480);
    expect(snapSplitterValue(300.4, 120, 480, [], 8)).toBe(300);
    expect(snapSplitterValue(300.6, 120, 480, BOTTOM_DOCK_SIZE.steps, 0)).toBe(301);
  });

  it("lands on a step within the snap distance, and leaves any other size where it is", () => {
    expect(snapSplitterValue(276, 200, 480, SIDEBAR, 8)).toBe(280);
    expect(snapSplitterValue(288, 200, 480, SIDEBAR, 8)).toBe(280);
    expect(snapSplitterValue(289, 200, 480, SIDEBAR, 8)).toBe(289);
    expect(snapSplitterValue(226, 120, 480, BOTTOM_DOCK_SIZE.steps, 8)).toBe(220);
    expect(snapSplitterValue(353, 120, 480, BOTTOM_DOCK_SIZE.steps, 8)).toBe(360);
    // A drawer snaps from further away.
    expect(snapSplitterValue(660, 400, 1280, RESIZE_STEPS.drawer, 40)).toBe(640);
    expect(snapSplitterValue(921, 400, 1280, RESIZE_STEPS.drawer, 40)).toBe(960);
    expect(snapSplitterValue(441, 400, 1280, RESIZE_STEPS.drawer, 40)).toBe(441);
  });

  it("lands on the nearer of two steps in reach", () => {
    expect(snapSplitterValue(105, 0, 200, [100, 112], 8)).toBe(100);
    expect(snapSplitterValue(108, 0, 200, [100, 112], 8)).toBe(112);
  });

  it("never snaps to a step outside the range", () => {
    expect(snapSplitterValue(355, 120, 340, BOTTOM_DOCK_SIZE.steps, 8)).toBe(340);
    expect(snapSplitterValue(125, 150, 480, BOTTOM_DOCK_SIZE.steps, 8)).toBe(150);
    // The window allows 936 px, so a drawer let go near 960 stays where the range holds it.
    expect(snapSplitterValue(950, 400, drawerMaxWidthOf(1000), RESIZE_STEPS.drawer, 40)).toBe(936);
  });

  it("moves to the next stop with Shift and an arrow, and stays put at either end", () => {
    expect(nextSplitterStop(280, 1, 200, 480, SIDEBAR)).toBe(360);
    expect(nextSplitterStop(360, 1, 200, 480, SIDEBAR)).toBe(480);
    expect(nextSplitterStop(480, 1, 200, 480, SIDEBAR)).toBe(480);
    expect(nextSplitterStop(300, -1, 200, 480, SIDEBAR)).toBe(280);
    expect(nextSplitterStop(280, -1, 200, 480, SIDEBAR)).toBe(200);
    expect(nextSplitterStop(200, -1, 200, 480, SIDEBAR)).toBe(200);
  });

  it("counts the range's own ends as stops, skips steps outside it and takes the steps in any order", () => {
    expect(nextSplitterStop(208, 1, 208, 400, SIDEBAR)).toBe(280);
    expect(nextSplitterStop(360, 1, 208, 400, SIDEBAR)).toBe(400);
    expect(nextSplitterStop(400, -1, 208, 400, SIDEBAR)).toBe(360);
    expect(nextSplitterStop(220, 1, 120, 480, [360, 120, 220])).toBe(360);
    // A drawer step wider than the window allows gives way to the widest it allows.
    expect(nextSplitterStop(640, 1, 400, drawerMaxWidthOf(1000), RESIZE_STEPS.drawer)).toBe(936);
  });
});
