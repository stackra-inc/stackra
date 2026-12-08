/**
 * Stackra file contract:
 * Purpose: `ResizeHandleOptions`, what `useResizeHandle` needs to turn a strip into a window splitter: the width it
 *          moves, its bounds, which edge of the box the strip sits on, the axis and arrow step it moves along, and what
 *          a drag, a press, a double click and extra keys do.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12); WAI-ARIA window splitter pattern; owner request 2026-10-29 (STA-1371);
 *          STA-3811 (the block axis, for the bottom dock).
 */

/** The options of `useResizeHandle`. */
export interface ResizeHandleOptions {
  /** The box's width now, in pixels; its height on the block axis. */
  readonly width: number;
  /** The narrowest width (the lowest height on the block axis), for Home. */
  readonly minWidth: number;
  /** The widest width (the highest height on the block axis), for End. */
  readonly maxWidth: number;
  /**
   * The logical edge of the box the strip sits on: `end` for a box at the start of the page (a sidebar), whose width
   * grows as the strip moves towards the end; `start` for a box at the end of the page (a side panel, or on the block
   * axis a bottom dock, which grows as its top edge moves up).
   */
  readonly edge: "start" | "end";
  /**
   * The axis the strip moves along: `inline` (the default) for a strip beside a box, moved with Left and Right and
   * mirrored in right-to-left; `block` for a strip above or below a box, moved with Up and Down and never mirrored.
   */
  readonly axis?: "inline" | "block" | undefined;
  /** How far one arrow key moves the edge, in pixels. Defaults to 16. */
  readonly step?: number | undefined;
  /** A selector of the element that takes `data-resizing` while a drag runs (to turn its width transition off). */
  readonly resizing: string;
  /** Sets the width from the keyboard, and from a drag unless `onDrag` is given; the caller clamps. */
  readonly onResize: (width: number) => void;
  /** Called on each drag move past the slop with the unclamped width and the distance moved, instead of `onResize`. */
  readonly onDrag?: ((width: number, delta: number) => void) | undefined;
  /** Called when the strip is pressed and released without a drag. */
  readonly onPress?: (() => void) | undefined;
  /** Called on a double click, to put the width back where it started. */
  readonly onReset?: (() => void) | undefined;
  /** Extra keys, by `KeyboardEvent.key`, on top of the arrows, Home and End. */
  readonly keys?: Readonly<Record<string, () => void>> | undefined;
}
