/**
 * Stackra file contract:
 * Purpose: the web `Grid`: equal columns, a fixed count or as many as fit at `minItemWidth`, with an even gap.
 * Boundary: a CSS grid `div`; with `minItemWidth` the columns come from `auto-fill`, and a cell never overflows a
 *           container narrower than the minimum (`min(…, 100%)`). Cells fill in reading order, so it mirrors in
 *           right-to-left. Passes every `div` prop through; a caller's `style` merges over the columns. Each cell
 *           may shrink below its content (`min-w-0`, at zero specificity, so a cell's own `min-w-*` still wins), so
 *           a long line wraps inside its cell instead of overflowing it; `isContentSized` turns that off (STA-3690).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-1371 (wave C); STA-3690.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { SPACE_GAP_CLASS } from "#core/constants/space-gap-class.constant";
import type { GridProps } from "#react/layout/grid.props";

/** Cells in equal columns. */
export function Grid({
  children,
  gap = "md",
  columns,
  minItemWidth,
  isContentSized = false,
  className,
  style,
  ...rest
}: GridProps): ReactElement {
  const template =
    columns === undefined && minItemWidth !== undefined
      ? `repeat(auto-fill, minmax(min(${minItemWidth}px, 100%), 1fr))`
      : `repeat(${Math.max(1, Math.floor(columns ?? 2))}, minmax(0, 1fr))`;
  return (
    <div
      {...rest}
      data-slot="grid"
      className={cn(
        "grid min-w-0",
        SPACE_GAP_CLASS[gap],
        // Cells shrink to their tracks, so content wraps inside a cell instead of overflowing it (STA-3690). Zero
        // specificity (`:where()`), so a cell's own `min-w-*` still wins over this default, which `*:` would undo.
        !isContentSized && "[:where(&>*)]:min-w-0",
        className,
      )}
      style={{ gridTemplateColumns: template, ...style }}
    >
      {children}
    </div>
  );
}
