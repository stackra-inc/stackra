/**
 * Stackra file contract:
 * Purpose: `SplitterContractProps`, the props of the `Splitter`: one resize handle on the edge between two zones, a
 *          window splitter that sets the size of the box beside it, with its bounds, its default (where a double-click
 *          goes back to), the snap steps a drag lands on and Shift steps through, how it lies and which edge of the box
 *          it sits on, and its name.
 * Boundary: types only. Web only: on a phone one zone shows at a time, so there is no native twin. The size is always
 *           the caller's (`value` and `onChange`); the splitter never keeps one of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA window splitter pattern; STA-3811 (every edge between zones has a
 *          handle: snap steps, a default a double-click goes back to, arrow keys by 8, Shift by the next step).
 */
import type { Orientation } from "#contracts/enums/orientation.enum";

/**
 * Props of the `Splitter`: a focusable handle on the edge between two zones. A drag moves the edge with the pointer and
 * lands on a snap step it comes close to; the arrow keys move it 8 px, Shift with them goes to the next step, Home and
 * End go to the smallest and largest size, and a double-click goes back to the default.
 */
export interface SplitterContractProps {
  /** The size now, in pixels, of the box the splitter resizes: its width beside it, or its height above or below it. */
  readonly value: number;
  /** The smallest size, in pixels; Home goes there. */
  readonly minValue: number;
  /** The largest size, in pixels; End goes there. */
  readonly maxValue: number;
  /** The box's default size, in pixels, which a double-click goes back to. */
  readonly defaultValue?: number | undefined;
  /**
   * The sizes the edge snaps to, in pixels, such as 200, 280, 360 and 480: a drag that comes within `snapDistance` of
   * one lands on it, and Shift with an arrow key goes to the next stop (the smallest size, these steps, the largest).
   * A step outside the range is skipped.
   */
  readonly steps?: readonly number[] | undefined;
  /** How close a drag must come to a step to land on it, in pixels. Defaults to 8. */
  readonly snapDistance?: number | undefined;
  /** How far one arrow key moves the edge, in pixels. Defaults to 8. */
  readonly step?: number | undefined;
  /**
   * How the splitter lies: `vertical` (the default) between boxes side by side, moved with Left and Right along the
   * reading direction, so it mirrors in right-to-left; `horizontal` between stacked boxes, moved with Up and Down.
   */
  readonly orientation?: Orientation | undefined;
  /**
   * The edge of the box the splitter sits on: `end` (the default) when the box comes first, as a sidebar or the first
   * of two panes, so moving the splitter towards the end (or down) grows it; `start` when the box comes after it, as a
   * side panel at the end or a dock along the bottom.
   */
  readonly edge?: "start" | "end" | undefined;
  /** The splitter's accessible name, such as "Resize sidebar". Defaults to "Resize" in the app's language. */
  readonly label?: string | undefined;
  /**
   * True while the box can't be resized (folded, say): the splitter leaves the tab order and the accessibility tree,
   * and its keys and double-click do nothing.
   */
  readonly isDisabled?: boolean | undefined;
  /** Called with each new size, held inside the range in whole pixels. */
  readonly onChange: (value: number) => void;
  /**
   * Called on a double-click instead of going back to `defaultValue`, for a default that is not a size (a drawer that
   * opens at the full width).
   */
  readonly onResetSize?: (() => void) | undefined;
  /**
   * Collapses the box: Enter calls it, and so does a drag past half the smallest size (the WAI-ARIA window splitter's
   * collapse).
   */
  readonly onCollapse?: (() => void) | undefined;
}
