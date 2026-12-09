/**
 * Stackra file contract:
 * Purpose: `useResizeHandle`, the pointer and keyboard handlers of a resize strip (a window splitter), behind
 *          `Splitter` and the data grid's column edge: a press-and-drag with a small slop moves the width with the
 *          pointer and lands on a snap step it comes within `snapDistance` of, a press without a drag is a press, a
 *          double click resets (when the caller says how), Left and Right (Up and Down on the block axis) move the
 *          edge 16 px (or `step`) in that screen direction, with `steps` Shift and an arrow go to the next stop, Home
 *          and End jump to the narrowest and widest, and with `onCollapse` Enter or a drag past half the narrowest
 *          collapses the box.
 * Boundary: handlers only; `Splitter` draws the strip and its ARIA (`role="separator"`, the values). Every width it
 *           sets is held inside the bounds in whole pixels. An inline strip's edge is logical, so right-to-left mirrors
 *           the drag and the arrows; a block strip runs up and down and never mirrors. While a drag runs, the
 *           `resizing` element takes `data-resizing`, so its width follows the pointer without easing. A key it acts on
 *           goes no further, so the keys of the page around it never see it.
 * Runtime: browser
 * Governing contract: ADR 0305; WAI-ARIA window splitter pattern; WCAG 2.2 SC 2.1.1 and 2.5.7; owner request
 *          2026-10-29 (STA-1371); STA-3811 (the block axis, for the bottom dock; snap steps, Shift and collapse, for
 *          the Splitter).
 */
import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

import { RESIZE_SLOP } from "#core/constants/resize-slop.constant";
import { nextSplitterStop } from "#core/functions/next-splitter-stop.function";
import { snapSplitterValue } from "#core/functions/snap-splitter-value.function";
import type { ResizeHandleOptions } from "#react/hooks/resize-handle-options.type";

/** How far one arrow key moves the edge by default, in pixels. */
const STEP = 16;

/** No snap steps: a width is only held inside its bounds. */
const NO_STEPS: readonly number[] = Object.freeze([]);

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
  steps,
  snapDistance = 0,
  resizing,
  onResize,
  onDrag,
  onPress,
  onReset,
  onCollapse,
}: ResizeHandleOptions): ResizeHandlers {
  const drag = useRef<{ at: number; width: number; moved: boolean } | null>(null);
  /** Sets `next` held inside the bounds, on a step within `distance` of it. */
  const resizeTo = (next: number, distance: number) =>
    onResize(snapSplitterValue(next, minWidth, maxWidth, steps ?? NO_STEPS, distance));
  /** Moves the edge one way: towards a larger box (`1`) or a smaller one (`-1`); with Shift, to the next stop. */
  const move = (direction: 1 | -1, isStop: boolean) =>
    resizeTo(
      isStop && steps !== undefined
        ? nextSplitterStop(width, direction, minWidth, maxWidth, steps)
        : width + step * direction,
      0,
    );
  const mark = (event: PointerEvent<HTMLElement>, isOn: boolean) => {
    const box = resizing === undefined ? null : event.currentTarget.closest(resizing);
    if (isOn) box?.setAttribute("data-resizing", "");
    else box?.removeAttribute("data-resizing");
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    drag.current = null;
    mark(event, false);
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
      mark(event, true);
      const next = start.width + delta;
      if (onDrag !== undefined) onDrag(next, delta);
      else if (onCollapse !== undefined && next < minWidth / 2) onCollapse();
      else resizeTo(next, snapDistance);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (event) => {
      const growth = growthOf(event.currentTarget, edge, axis);
      const [forwards, back] = ARROWS[axis];
      const moves: Readonly<Record<string, () => void>> = {
        [forwards]: () => move(growth, event.shiftKey),
        [back]: () => move(growth === 1 ? -1 : 1, event.shiftKey),
        Home: () => onResize(minWidth),
        End: () => onResize(maxWidth),
        ...(onCollapse === undefined ? {} : { Enter: onCollapse }),
      };
      const act = moves[event.key];
      if (act === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      act();
    },
    ...(onReset === undefined ? {} : { onDoubleClick: () => onReset() }),
  };
}
