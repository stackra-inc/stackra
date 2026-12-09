/**
 * Stackra file contract:
 * Purpose: `modalWindowShapeOf`, the shape a `Modal` with `size="window"` takes: the full-screen `sheet` in a compact
 *          viewport (below 1024 px), else `expanded` while the person asked for it and the page offers Expand, else
 *          the centred `window`.
 * Boundary: pure; `useModalWindow` calls it and the web `Modal` draws each shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811 (the Settings window: Expand on big pages, small windows).
 */
import type { ModalWindowShape } from "#contracts/enums/modal-window-shape.enum";

/**
 * The shape of a window modal.
 *
 * @param state - whether the viewport is compact, whether the person expanded the window, and whether the page in it
 *   offers Expand.
 * @returns `sheet`, `expanded` or `window`.
 * @example
 * modalWindowShapeOf({ isCompact: false, isExpanded: true, canExpand: true }); // "expanded"
 * modalWindowShapeOf({ isCompact: false, isExpanded: true, canExpand: false }); // "window"
 * modalWindowShapeOf({ isCompact: true, isExpanded: false, canExpand: true }); // "sheet"
 */
export function modalWindowShapeOf(state: {
  readonly isCompact: boolean;
  readonly isExpanded: boolean;
  readonly canExpand: boolean;
}): ModalWindowShape {
  if (state.isCompact) return "sheet";
  return state.isExpanded && state.canExpand ? "expanded" : "window";
}
