/**
 * Stackra file contract:
 * Purpose: the web `Splitter`: one accessible resize handle on the edge between two zones, a focusable window
 *          splitter (`role="separator"` with its orientation, value, bounds and name) on `useResizeHandle`. A drag
 *          moves the edge with the pointer and lands on a snap step (`steps`) it comes within `snapDistance` (8 px)
 *          of; an arrow key moves the edge `step` (8 px), Shift with it goes to the next stop (the smallest size, the
 *          steps inside the range, the largest), Home and End go to the smallest and largest, and a double-click goes
 *          back to `defaultValue` (or calls `onResetSize`). With `onCollapse`, Enter or a drag past half the smallest
 *          size collapses the box. `vertical` (the default) sits between boxes side by side and moves along the
 *          reading direction, so right-to-left mirrors the drag and the arrows; `horizontal` sits between stacked
 *          boxes and never mirrors.
 * Boundary: the caller owns the size and places the strip (an absolute strip on its box's edge, through `className`);
 *           the splitter draws a 6 px grip whose line is clear at rest, where the zones' own border shows, and 3 px in
 *           the accent while pointed at or the focus colour while focused, so colour is never the only sign of focus.
 *           Tokens only, so light and dark follow the theme. `isDisabled` takes it out of the tab order and the
 *           accessibility tree; only `onPress` and `onDragMove` still reach the pointer then. Web only: on a phone one
 *           zone shows at a time, with a switcher, so there is no native twin.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305; WAI-ARIA window splitter pattern; WCAG 2.2 SC 2.1.1, 2.4.7,
 *          2.5.7 and 4.1.2; STA-3811 (every edge between zones has a handle: 1 px at rest, a 3 px line on hover, a 6 px
 *          grip; snap steps, a double-click reset, arrow keys by 8 and Shift by the next step).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { SPLITTER_KEYS } from "#core/constants/splitter-keys.constant";
import { useResizeHandle } from "#react/hooks/use-resize-handle";
import { useUiText } from "#react/hooks/use-ui-text";
import type { SplitterProps } from "#react/splitter/splitter.props";

/** How far one arrow key moves the edge, in pixels. */
const STEP = 8;

/** How close a drag must come to a snap step to land on it, in pixels. */
const SNAP_DISTANCE = 8;

/** No snap steps: Shift with an arrow goes to either end. */
const NO_STEPS: readonly number[] = Object.freeze([]);

/** A drag that resizes nothing, for a disabled splitter without a drag of its own. */
const IGNORE = (): void => undefined;

/** The strip: a grip on the edge it is placed on, whose line shows while pointed at or focused. */
const STRIP = [
  "absolute z-(--z-sticky) touch-none outline-none",
  "after:absolute after:inset-0 after:m-auto after:bg-transparent after:transition-colors",
  "motion-reduce:after:transition-none hover:after:bg-accent focus-visible:after:bg-focus",
].join(" ");

/** The 6 px grip and its line (1 px, 3 px while pointed at or focused) for each way the splitter lies. */
const AXIS = {
  vertical:
    "inset-y-0 w-1.5 cursor-col-resize after:w-px hover:after:w-0.75 focus-visible:after:w-0.75",
  horizontal:
    "inset-x-0 h-1.5 cursor-row-resize after:h-px hover:after:h-0.75 focus-visible:after:h-0.75",
} as const;

/** One resize handle on the edge between two zones. */
export function Splitter({
  value,
  minValue,
  maxValue,
  defaultValue,
  steps = NO_STEPS,
  snapDistance = SNAP_DISTANCE,
  step = STEP,
  orientation = "vertical",
  edge = "end",
  label,
  isDisabled = false,
  onChange,
  onResetSize,
  onCollapse,
  onPress,
  onDragMove,
  resizing,
  className,
  ...rest
}: SplitterProps): ReactElement {
  const t = useUiText();
  const { onKeyDown, onDoubleClick, ...pointer } = useResizeHandle({
    width: value,
    minWidth: minValue,
    maxWidth: maxValue,
    edge,
    axis: orientation === "vertical" ? "inline" : "block",
    step,
    steps,
    snapDistance,
    resizing,
    onResize: onChange,
    onDrag: onDragMove ?? (isDisabled ? IGNORE : undefined),
    onPress,
    onReset: onResetSize ?? (defaultValue === undefined ? undefined : () => onChange(defaultValue)),
    onCollapse,
  });
  return (
    <div
      data-slot="splitter"
      {...rest}
      {...pointer}
      {...(isDisabled
        ? { "aria-hidden": true }
        : {
            role: "separator",
            tabIndex: 0,
            "aria-orientation": orientation,
            "aria-label": label ?? t(SPLITTER_KEYS.ui.splitter.label),
            "aria-valuenow": value,
            "aria-valuemin": minValue,
            "aria-valuemax": maxValue,
            onKeyDown,
            onDoubleClick,
          })}
      className={cn(STRIP, AXIS[orientation], className)}
    />
  );
}
