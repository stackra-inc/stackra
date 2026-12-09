/**
 * Stackra file contract:
 * Purpose: `RESIZE_STEPS`, the sizes each resizable zone's `Splitter` snaps to and Shift with an arrow key steps
 *          through, in pixels: the sidebar 200, 280, 360 and 480; the side panel 300, 380, 480 and 600; a split view's
 *          first pane 360, 440 and 560; a drawer its width scale, 400, 640 and 960.
 * Boundary: data only; `Sidebar.Rail`, `SidePanel.Handle`, `SplitView`, `Drawer` and the drawers addressed by the URL
 *           read it. A step outside a zone's range is never landed on, and the range's own ends are always stops. The
 *           bottom dock's steps are `BOTTOM_DOCK_SIZE.steps`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (every edge between zones snaps
 *          to the shell steps; one drawer width scale).
 */
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";

/** The snap steps of each resizable zone. */
export const RESIZE_STEPS = Object.freeze({
  sidebar: Object.freeze([200, 280, 360, 480]),
  sidePanel: Object.freeze([300, 380, 480, 600]),
  splitView: Object.freeze([360, 440, 560]),
  drawer: Object.freeze([DRAWER_WIDTHS.narrow, DRAWER_WIDTHS.standard, DRAWER_WIDTHS.wide]),
});
