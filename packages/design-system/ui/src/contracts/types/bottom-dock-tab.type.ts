/**
 * Stackra file contract:
 * Purpose: `BottomDockTab`, one tab of a `BottomDock`: a stable id, the words on the tab and an optional count.
 * Boundary: types only. The tab carries no content: the dock asks the app to draw the selected tab's panel by its id,
 *           so a tab the app moves to another host keeps its id and its content.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA 1.2 tabs pattern; STA-3811 (the bottom dock).
 */

/** One tab of a bottom dock. */
export interface BottomDockTab {
  /** A stable id: the selection, `renderPanel` and a move to another host all name the tab by it. */
  readonly id: string;
  /** The words on the tab, such as "Problems". */
  readonly label: string;
  /** A count after the words, such as the number of problems; drawn only above zero, and read as part of the tab's name. */
  readonly count?: number | undefined;
}
