/**
 * Stackra file contract:
 * Purpose: the web `SidePanel.Strip`: while the panel is folded to its strip (`state="strip"`), a 40 px column at the
 *          end edge holding a `SidePanel.StripItem` for each of the panel's tabs, so every tab and its count stay one
 *          press away. It is a group named by the SidePanel's `label`.
 * Boundary: drawn only in the strip state and in the page: below the drawer breakpoint the strip is the shut panel, and
 *           the launcher stands in for it. Placed after `SidePanel.Panel`, it takes the panel's place on the logical end
 *           edge, so it follows right-to-left. Focus comes back to its first tab when the panel folds with focus inside
 *           and nothing opened it.
 * Runtime: browser
 * Governing contract: ADR 0305; ADR 0060 (right-to-left); WCAG 2.2 SC 1.3.1, 2.1.1 and 4.1.2; STA-3811 (the folded
 *          strip).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import type { SidePanelStripProps } from "#react/side-panel/side-panel-strip.props";
import { useSidePanel } from "#react/side-panel/use-side-panel";

/** The panel's folded strip of tabs. */
export function SidePanelStrip({ className, ...rest }: SidePanelStripProps): ReactElement | null {
  const { state, isDrawer, label, panelId } = useSidePanel();
  if (state !== "strip" || isDrawer) return null;
  return (
    <div
      {...rest}
      role="group"
      aria-label={label}
      data-slot="side-panel-strip"
      data-side-panel-strip={panelId}
      className={cn(
        "flex h-full w-10 shrink-0 flex-col items-center gap-1 border-s border-separator bg-surface py-2",
        className,
      )}
    />
  );
}
