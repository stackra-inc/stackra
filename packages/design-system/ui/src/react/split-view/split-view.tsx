/**
 * Stackra file contract:
 * Purpose: the web `SplitView`: from the tablet size class a grid of the list pane (`primaryWidth` wide, a border at
 *          its inline end) and the detail pane, each a named region; below it one pane at a time, `isSecondaryShown`
 *          choosing which. With `isResizable` the shared `Splitter` on the border resizes the list pane by pointer and
 *          keyboard (it lands on 360, 440 or 560 px within 8 px, and a double click goes back to `primaryWidth`), on
 *          the same pane engine as `Sidebar` and `SidePanel` (`usePaneWidth`).
 * Boundary: the size class comes from `#react/use-breakpoint/use-breakpoint`; the grid follows the reading direction,
 *           so the list sits on the right in Arabic, and so do the strip and its arrows. Navigation between the panes
 *           on a phone is the app's.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); wave 3c mobile interactions (owner approval 2026-10-28); WAI-ARIA window
 *          splitter pattern; WCAG 2.2 SC 1.3.1 (named regions), 2.1.1 and 2.5.7; STA-1371 (shared pane engine);
 *          STA-3811 (the shared Splitter and the steps of the edge between two panes).
 */
import { cn } from "@heroui/react";
import { useId, type ReactElement } from "react";

import { RESIZE_STEPS } from "#core/constants/resize-steps.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { usePaneWidth } from "#react/hooks/use-pane-width";
import { useUiText } from "#react/hooks/use-ui-text";
import type { SplitViewProps } from "#react/split-view/split-view.props";
import { Splitter } from "#react/splitter/splitter";
import { useBreakpoint } from "#react/use-breakpoint/use-breakpoint";

/** A list and its detail, side by side when they fit and one at a time on a phone. */
export function SplitView({
  primary,
  secondary,
  isSecondaryShown = false,
  primaryLabel,
  secondaryLabel,
  primaryWidth = 320,
  isResizable = false,
  minPrimaryWidth = 240,
  maxPrimaryWidth = 560,
  onPrimaryWidthChange,
  storageKey,
  className,
  style,
  ...rest
}: SplitViewProps): ReactElement {
  const t = useUiText();
  const primaryId = `split-view-${useId().replaceAll(/[^a-zA-Z0-9]/gu, "")}`;
  const isSplit = useBreakpoint().sizeClass !== "phone";
  // A fixed pane follows `primaryWidth`; a resizable one starts there and then owns its width.
  const pane = usePaneWidth({
    width: isResizable ? undefined : primaryWidth,
    defaultWidth: primaryWidth,
    minWidth: isResizable ? minPrimaryWidth : primaryWidth,
    maxWidth: isResizable ? maxPrimaryWidth : primaryWidth,
    onWidthChange: onPrimaryWidthChange,
    storageKey,
  });
  return (
    <div
      {...rest}
      data-slot="split-view"
      className={cn("relative grid min-h-0", className)}
      style={{
        gridTemplateColumns: isSplit ? `${pane.width}px minmax(0, 1fr)` : "minmax(0, 1fr)",
        ...style,
      }}
    >
      {isSplit || !isSecondaryShown ? (
        <section
          id={primaryId}
          aria-label={primaryLabel}
          className={cn("min-h-0 overflow-auto", isSplit && "border-e border-separator")}
        >
          {primary}
        </section>
      ) : null}
      {isSplit || isSecondaryShown ? (
        <section aria-label={secondaryLabel} className="min-h-0 overflow-auto">
          {secondary}
        </section>
      ) : null}
      {isSplit && isResizable ? (
        <Splitter
          value={pane.width}
          minValue={minPrimaryWidth}
          maxValue={maxPrimaryWidth}
          defaultValue={primaryWidth}
          steps={RESIZE_STEPS.splitView}
          resizing="[data-slot=split-view]"
          label={t(UI_KEYS.ui.split_view.resize)}
          onChange={pane.setWidth}
          aria-controls={primaryId}
          data-slot="split-view-handle"
          // On the list pane's end border, centred by half the grip; both follow the reading direction.
          style={{ insetInlineStart: pane.width }}
          className="-ms-0.75"
        />
      ) : null}
    </div>
  );
}
