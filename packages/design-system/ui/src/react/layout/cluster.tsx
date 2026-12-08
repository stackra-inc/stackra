/**
 * Stackra file contract:
 * Purpose: the web `Cluster`: items in a row that wraps onto the next line when it runs out of room, with an even gap.
 * Boundary: a plain `div`, no surface; flex rows start on the reading side, so it mirrors in right-to-left. Passes
 *           every `div` prop through. Each item may shrink below its content (`min-w-0`, at zero specificity, so an
 *           item's own `min-w-*` still wins), so an item longer than the row takes a line of its own and wraps its
 *           text there instead of overflowing at phone width; `isSingleLine` keeps one line and `isContentSized`
 *           keeps the items' content widths (STA-3690).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-1371 (wave C); STA-3690.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { SPACE_GAP_CLASS } from "#core/constants/space-gap-class.constant";
import type { ClusterProps } from "#react/layout/cluster.props";

/** The cross-axis class of each alignment. */
const ALIGN = {
  center: "items-center",
  start: "items-start",
  end: "items-end",
  baseline: "items-baseline",
} as const;

/** The main-axis class of each justification. */
const JUSTIFY = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
} as const;

/** Items in a wrapping row. */
export function Cluster({
  children,
  gap = "sm",
  align = "center",
  justify = "start",
  isSingleLine = false,
  isContentSized = false,
  className,
  ...rest
}: ClusterProps): ReactElement {
  return (
    <div
      {...rest}
      data-slot="cluster"
      className={cn(
        "flex min-w-0",
        // Wraps by default; one line only when asked (STA-3690).
        isSingleLine ? "flex-nowrap" : "flex-wrap",
        // Items shrink to the row, so a long one never pushes it past its container (STA-3690). Zero specificity
        // (`:where()`), so an item's own `min-w-*` still wins over this default, which Tailwind's `*:` would undo.
        !isContentSized && "[:where(&>*)]:min-w-0",
        SPACE_GAP_CLASS[gap],
        ALIGN[align],
        JUSTIFY[justify],
        className,
      )}
    >
      {children}
    </div>
  );
}
