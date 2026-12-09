/**
 * Stackra file contract:
 * Purpose: the web `Sidebar.Rail`: a thin strip on the sidebar's inner edge, the shared `Splitter`. On a sidebar that
 *          cannot resize, or a collapsed one, a click collapses or expands it. On an open resizable sidebar the strip
 *          is a focusable window splitter: a drag sets the width and lands on 200, 280, 360 or 480 px within 8 px (a
 *          drag towards the edge past half the narrowest width collapses it), a double click goes back to the width it
 *          started at, Left and Right change the width by 8 px (in the reading direction), Shift with them goes to the
 *          next of those steps, Home and End jump to the narrowest and widest, and Enter collapses.
 * Boundary: the pointer convenience; `Sidebar.Trigger` is the keyboard path to collapse, so a rail that cannot resize
 *           is a disabled splitter, out of the tab order. On an open resizable sidebar a press alone does nothing, so a
 *           double click resets the width without folding and unfolding the sidebar on the way. The strip sits on the
 *           logical end edge, so it follows the sidebar in right-to-left. While dragging the sidebar's width transition
 *           is off, so the edge follows the pointer. The drag, the double click, the keys and the look are the
 *           Splitter's; the strip is 16 px wide, as it is also the press target.
 * Runtime: browser
 * Governing contract: ADR 0305; WAI-ARIA window splitter pattern; WCAG 2.2 SC 2.1.1 and 2.5.7; owner request
 *          2026-10-29 (STA-1371); STA-3811 (a double click resets the edge; the shared Splitter and the side panel's
 *          steps).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { RESIZE_SLOP } from "#core/constants/resize-slop.constant";
import { RESIZE_STEPS } from "#core/constants/resize-steps.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import type { SidebarRailProps } from "#react/sidebar/sidebar-rail.props";
import { useSidebar } from "#react/sidebar/use-sidebar";
import { Splitter } from "#react/splitter/splitter";

/** The sidebar's resize and toggle strip. */
export function SidebarRail({ className, ...rest }: SidebarRailProps): ReactElement | null {
  const t = useUiText();
  const sidebar = useSidebar();
  const { isCollapsed, setCollapsed, collapsible, isResizable, isMobile } = sidebar;
  const canResize = isResizable && !isCollapsed;
  if (isMobile || collapsible === "none") return null;

  return (
    <Splitter
      {...rest}
      value={sidebar.width}
      minValue={sidebar.minWidth}
      maxValue={sidebar.maxWidth}
      defaultValue={sidebar.defaultWidth}
      steps={RESIZE_STEPS.sidebar}
      resizing="[data-slot=sidebar]"
      label={t(UI_KEYS.ui.sidebar.resize)}
      isDisabled={!canResize}
      onChange={sidebar.setWidth}
      onCollapse={() => setCollapsed(true)}
      // Out of reach of a resize, a press folds or unfolds, and a drag out of a collapsed sidebar opens it.
      onPress={canResize ? undefined : () => setCollapsed(!isCollapsed)}
      onDragMove={
        canResize
          ? undefined
          : (_width, delta) => {
              if (isCollapsed && delta > RESIZE_SLOP * 4) setCollapsed(false);
            }
      }
      aria-controls={canResize ? sidebar.panelId : undefined}
      data-slot="sidebar-rail"
      className={cn(
        "group/rail -end-2 w-4",
        canResize
          ? ""
          : isCollapsed
            ? "cursor-e-resize rtl:cursor-w-resize"
            : "cursor-w-resize rtl:cursor-e-resize",
        className,
      )}
    />
  );
}
