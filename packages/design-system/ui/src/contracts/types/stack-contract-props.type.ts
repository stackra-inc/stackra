/**
 * Stackra file contract:
 * Purpose: `StackContractProps`, the props every runtime's `Stack` takes: children in a column with an even gap from
 *          the spacing scale.
 * Boundary: types only; a layout primitive draws no landmark, heading or surface. Children shrink to the column by
 *           default (`isContentSized` opts out, STA-3690).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-1371 (owner request 2026-10-29, wave C); STA-3690.
 */
import type { ReactNode } from "react";

import type { Space } from "#contracts/enums/space.enum";

/** Props shared by the web and native `Stack`. */
export interface StackContractProps {
  /** The blocks, from top to bottom. */
  readonly children?: ReactNode;
  /** The space between blocks. Defaults to `md` (16px). */
  readonly gap?: Space | undefined;
  /** How each block sits across the column: `stretch` (full width, the default), `start`, `center` or `end`. */
  readonly align?: "stretch" | "start" | "center" | "end" | undefined;
  /**
   * True to let each child keep its content's minimum width (the CSS default) instead of shrinking to fit. Off by
   * default: every child may shrink below its content (`min-width: 0`), and a block that is not stretched (`align`
   * start, center or end) is capped at the column's width (`max-width: 100%`), so a long line wraps or truncates
   * inside the part instead of overflowing it at phone width (STA-3690). Turn it on only for a child that must never
   * shrink, such as a fixed-width chart. Native layout has no automatic minimum size, so React Native ignores it.
   */
  readonly isContentSized?: boolean | undefined;
}
