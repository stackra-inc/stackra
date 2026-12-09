/**
 * Stackra file contract:
 * Purpose: `DrawerResizeHandle`, the resize edge of a side drawer: the shared `Splitter` on the edge that faces the
 *          page. A drag follows the pointer and lands on 400, 640 or 960 px within 40 px of one; the arrow keys move
 *          the edge 8 px, Shift with them goes to the next of those steps (the one towards the page is wider), Home
 *          goes to the narrow step and End to the widest the window allows; a double click goes back to the width the
 *          drawer opens at.
 * Boundary: internal to `react/route-drawer`. The widths are the core functions'; the caller remembers each one. The
 *           drawer stands at the inline end, so the edge is its start edge and follows the reading direction. The line
 *           shows while pointed at or focused; the splitter itself is always reachable. `full` is set from the width
 *           menu; a full drawer has no resize edge.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); WAI-ARIA window splitter pattern; WCAG 2.2 SC
 *          2.1.1 and 2.5.7; STA-3051 (resize to 1280 px, a 40 px snap); owner ruling 2026-12-08 (snap points, arrows,
 *          Home and End follow the 400, 640 and 960 scale, STA-3811), whose rule for the arrows the Splitter rule
 *          replaced on 2026-12-09: on every separator, the URL drawers' too, the arrows move the edge 8 px and Shift
 *          with them goes to the next step (board P-G.3, STA-3811).
 */
import type { ReactElement } from "react";

import { RESIZE_STEPS } from "#core/constants/resize-steps.constant";
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Splitter } from "#react/splitter/splitter";

/** The resize edge of a side drawer. */
export function DrawerResizeHandle({
  width,
  fallback,
  onCommit,
}: {
  /** The drawer's width now, in pixels. */
  readonly width: number;
  /** The width the drawer opens at (pixels, or `"full"`), which a double click returns to. */
  readonly fallback: number | "full";
  /** Sets and remembers a width. */
  readonly onCommit: (width: number | "full") => void;
}): ReactElement {
  const t = useUiText();
  return (
    <Splitter
      value={width}
      minValue={ROUTE_DRAWER_RESIZE.minWidth}
      maxValue={drawerMaxWidthOf(typeof window === "undefined" ? width : window.innerWidth)}
      steps={RESIZE_STEPS.drawer}
      snapDistance={ROUTE_DRAWER_RESIZE.snapDistance}
      edge="start"
      label={t(UI_KEYS.ui.route_drawer.resize)}
      onChange={onCommit}
      onResetSize={() => onCommit(fallback)}
      data-slot="route-drawer-resize-handle"
      className="start-0"
    />
  );
}
