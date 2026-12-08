/**
 * Stackra file contract:
 * Purpose: `useResizeHandle`, the pointer and keyboard handlers of a resize strip (a window splitter), shared by
 *          `Sidebar.Rail`, `SidePanel.Handle` and `BottomDock`: a press-and-drag with a small slop moves the width with
 *          the pointer, a press without a drag is a press, a double click resets (when the caller says how), Left and
 *          Right (Up and Down on the block axis) move the edge 16 px (or `step`) in that screen direction, Home and End
 *          jump to the narrowest and widest.
 * Boundary: handlers only; the caller draws the strip and its ARIA (`role="separator"`, the values). An inline strip's
 *           edge is logical, so right-to-left mirrors the drag and the arrows; a block strip runs up and down and never
 *           mirrors. While a drag runs, the `resizing` element takes `data-resizing`, so its width follows the pointer
 *           without easing.
 * Runtime: browser
 * Governing contract: ADR 0305; WAI-ARIA window splitter pattern; WCAG 2.2 SC 2.1.1 and 2.5.7; owner request 2026-10-29
 *          (STA-1371); STA-3811 (the block axis, for the bottom dock).
 */
import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

import { RESIZE_SLOP } from "#core/constants/resize-slop.constant";
import type { ResizeHandleOptions } from "#react/hooks/resize-handle-options.type";

/** How far one arrow key moves the edge by default, in pixels. */
const STEP = 16;

/** The arrow that moves the edge forwards on screen (right, or down) and the one that moves it back, by axis. */
const ARROWS = {
  inline: ["ArrowRight", "ArrowLeft"],
  block: ["ArrowDown", "ArrowUp"],
} as const;

/** The handlers to spread on the strip. */
interface ResizeHandlers {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  readonly onDoubleClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
}

/**
 * +1 when moving forwards on screen (right, or down) grows the box, -1 when it shrinks it, from the edge and, on the
 * inline axis only, the text direction.
 */
const growthOf = (element: Element, edge: "start" | "end", axis: "inline" | "block"): 1 | -1 => {
  const rtl = axis === "inline" && getComputedStyle(element).direction === "rtl";
  return (edge === "end") !== rtl ? 1 : -1;
};

/** The pointer's position along the axis. */
const along = (event: PointerEvent<HTMLElement>, axis: "inline" | "block"): number =>
  axis === "block" ? event.clientY : event.clientX;

/** The handlers that make a strip resize a box. */
export function useResizeHandle({
  width,
  minWidth,
  maxWidth,
  edge,
  axis = "inline",
  step = STEP,
  resizing,
  onResize,
  onDrag,
  onPress,
  onReset,
  keys,
}: ResizeHandleOptions): ResizeHandlers {
  const drag = useRef<{ at: number; width: number; moved: boolean } | null>(null);
  const end = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    drag.current = null;
    event.currentTarget.closest(resizing)?.removeAttribute("data-resizing");
    if (start !== null && !start.moved) onPress?.();
  };
  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { at: along(event, axis), width, moved: false };
    },
    onPointerMove: (event) => {
      const start = drag.current;
      if (start === null) return;
      const delta = (along(event, axis) - start.at) * growthOf(event.currentTarget, edge, axis);
      if (!start.moved && Math.abs(delta) < RESIZE_SLOP) return;
      start.moved = true;
      event.currentTarget.closest(resizing)?.setAttribute("data-resizing", "");
      (onDrag ?? onResize)(start.width + delta, delta);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (event) => {
      const growth = growthOf(event.currentTarget, edge, axis);
      const [forwards, back] = ARROWS[axis];
      const moves: Record<string, () => void> = {
        [forwards]: () => onResize(width + step * growth),
        [back]: () => onResize(width - step * growth),
        Home: () => onResize(minWidth),
        End: () => onResize(maxWidth),
        ...keys,
      };
      const move = moves[event.key];
      if (move === undefined) return;
      event.preventDefault();
      move();
    },
    ...(onReset === undefined ? {} : { onDoubleClick: () => onReset() }),
  };
}
