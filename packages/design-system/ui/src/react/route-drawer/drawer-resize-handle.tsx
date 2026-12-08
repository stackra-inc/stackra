/**
 * Stackra file contract:
 * Purpose: `DrawerResizeHandle`, the resize edge of a side drawer: a vertical separator on the edge that faces the page.
 *          A drag follows the pointer and, let go, snaps to 400, 640 or 960 px within 40 px of one; the arrow keys
 *          step to the next of those steps (the one towards the page is wider), Home goes to the narrow step and End
 *          to the widest the window allows; a double click goes back to the width the drawer opens at.
 * Boundary: internal to `react/route-drawer`. The widths are the core functions'; the caller remembers the result.
 *           The edge is physical because a pointer's x is a screen coordinate, and the caller turns the reading
 *           direction into it. The bar shows while pointed at or focused; the separator itself is always reachable.
 *           `full` is set from the width menu; a full drawer has no resize edge.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); WAI-ARIA window splitter pattern; WCAG 2.2 SC
 *          2.1.1 and 2.5.7; STA-3051 (resize to 1280 px, a 40 px snap); owner ruling 2026-12-08 (snap points, arrows,
 *          Home and End follow the 400, 640 and 960 scale, STA-3811).
 */
import { useRef, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";

import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { ROUTE_DRAWER_RESIZE } from "#core/constants/route-drawer-resize.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { draggedDrawerWidth } from "#core/functions/dragged-drawer-width.function";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";
import { nextDrawerWidth } from "#core/functions/next-drawer-width.function";
import { snapDrawerWidth } from "#core/functions/snap-drawer-width.function";
import { useUiText } from "#react/hooks/use-ui-text";

/** The window's width now. */
const viewportWidth = (): number => window.innerWidth;

/** The resize edge of a side drawer docked to `edge`. */
export function DrawerResizeHandle({
  width,
  fallback,
  edge,
  onFollow,
  onCommit,
}: {
  /** The drawer's width now, in pixels. */
  readonly width: number;
  /** The width the drawer opens at (pixels, or `"full"`), which a double click returns to. */
  readonly fallback: number | "full";
  /** The screen edge the drawer is docked to. */
  readonly edge: "left" | "right";
  /** Follows a drag without remembering the width. */
  readonly onFollow: (width: number) => void;
  /** Sets and remembers a width. */
  readonly onCommit: (width: number | "full") => void;
}): ReactElement {
  const t = useUiText();
  const drag = useRef<{ readonly x: number; readonly width: number } | null>(null);

  const release = (event: PointerEvent<HTMLDivElement>): void => {
    const start = drag.current;
    if (start === null) return;
    drag.current = null;
    const viewport = viewportWidth();
    onCommit(
      snapDrawerWidth(
        draggedDrawerWidth(start.width, start.x, event.clientX, edge, viewport),
        viewport,
      ),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const viewport = viewportWidth();
    // Wider is towards the page: the left arrow for a drawer on the right edge, the right arrow for one on the left.
    const wider = edge === "right" ? "ArrowLeft" : "ArrowRight";
    const narrower = edge === "right" ? "ArrowRight" : "ArrowLeft";
    const target =
      event.key === wider
        ? nextDrawerWidth(width, 1, viewport)
        : event.key === narrower
          ? nextDrawerWidth(width, -1, viewport)
          : event.key === "Home"
            ? DRAWER_WIDTHS.narrow
            : event.key === "End"
              ? drawerMaxWidthOf(viewport)
              : undefined;
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    onCommit(clampDrawerWidth(target, viewport));
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={t(UI_KEYS.ui.route_drawer.resize)}
      aria-valuenow={width}
      aria-valuemin={ROUTE_DRAWER_RESIZE.minWidth}
      aria-valuemax={drawerMaxWidthOf(typeof window === "undefined" ? width : viewportWidth())}
      data-slot="route-drawer-resize-handle"
      className="group absolute inset-y-0 start-0 z-(--z-sticky) flex w-3 cursor-col-resize touch-none items-center justify-center outline-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start !== null)
          onFollow(draggedDrawerWidth(start.width, start.x, event.clientX, edge, viewportWidth()));
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={() => onCommit(fallback)}
      onKeyDown={onKeyDown}
    >
      <span
        aria-hidden
        className="h-10 w-1 rounded-[var(--radius-pill)] bg-separator opacity-0 transition-opacity group-hover:bg-accent group-hover:opacity-100 group-focus-visible:bg-focus group-focus-visible:opacity-100 motion-reduce:transition-none"
      />
    </div>
  );
}
