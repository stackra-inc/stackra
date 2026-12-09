/**
 * Stackra file contract:
 * Purpose: the web `SidePanel.Handle`: the resize edge on the panel's start border, the shared `Splitter`. A drag sets
 *          the open width live (the page reflows beside it) and lands on 300, 380, 480 or 600 px within 8 px; the arrow
 *          keys move the border 8 px that way, Shift with them goes to the next of those steps, Home and End jump to
 *          the narrowest and widest, and a double click goes back to the starting width.
 * Boundary: the drag, the keys and the look are the Splitter's. Drawn only while the panel is open in the page (not
 *           closed, expanded or a drawer). The border is logical, so it follows the panel in right-to-left, and so do
 *           the arrows.
 * Runtime: browser
 * Governing contract: ADR 0305; WAI-ARIA window splitter pattern; WCAG 2.2 SC 2.1.1 and 2.5.7; owner request 2026-10-29
 *          (STA-1371, side panel); STA-3811 (the shared Splitter and the right panel's steps).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { RESIZE_STEPS } from "#core/constants/resize-steps.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import type { SidePanelHandleProps } from "#react/side-panel/side-panel-handle.props";
import { useSidePanel } from "#react/side-panel/use-side-panel";
import { Splitter } from "#react/splitter/splitter";

/** The panel's resize edge. */
export function SidePanelHandle({ className, ...rest }: SidePanelHandleProps): ReactElement | null {
  const t = useUiText();
  const panel = useSidePanel();
  if (panel.state !== "open" || panel.isDrawer) return null;
  return (
    <Splitter
      {...rest}
      value={panel.width}
      minValue={panel.minWidth}
      maxValue={panel.maxWidth}
      defaultValue={panel.defaultWidth}
      steps={RESIZE_STEPS.sidePanel}
      edge="start"
      resizing="[data-slot=side-panel]"
      label={t(UI_KEYS.ui.side_panel.resize)}
      onChange={panel.setWidth}
      aria-controls={panel.panelId}
      data-slot="side-panel-handle"
      className={cn("start-0", className)}
    />
  );
}
