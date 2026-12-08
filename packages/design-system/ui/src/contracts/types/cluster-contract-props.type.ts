/**
 * Stackra file contract:
 * Purpose: `ClusterContractProps`, the props every runtime's `Cluster` takes: children in a row that wraps onto the
 *          next line when it runs out of room (tags, buttons, filters), with an even gap.
 * Boundary: types only; the row starts on the reading side, so it mirrors in right-to-left. It wraps and its items
 *           shrink by default (`isSingleLine` and `isContentSized` opt out, STA-3690).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-1371 (wave C); STA-3690.
 */
import type { ReactNode } from "react";

import type { Space } from "#contracts/enums/space.enum";

/** Props shared by the web and native `Cluster`. */
export interface ClusterContractProps {
  /** The items, in reading order. */
  readonly children?: ReactNode;
  /** The space between items, across and down. Defaults to `sm` (8px). */
  readonly gap?: Space | undefined;
  /** How items of different heights line up: `center` (the default), `start`, `end` or `baseline`. */
  readonly align?: "center" | "start" | "end" | "baseline" | undefined;
  /** Where each line's items sit: `start` (the default), `center`, `end` or `between` (spread to both ends). */
  readonly justify?: "start" | "center" | "end" | "between" | undefined;
  /**
   * True to keep every item on one line instead of wrapping. The items still shrink (unless `isContentSized`), so a
   * long one truncates or wraps its own text rather than pushing the row past its container. Off by default: the row
   * wraps (STA-3690).
   */
  readonly isSingleLine?: boolean | undefined;
  /**
   * True to let each child keep its content's minimum width (the CSS default) instead of shrinking to fit. Off by
   * default: every child may shrink below its content (`min-width: 0`), so a long line wraps or truncates inside the
   * part instead of overflowing it at phone width (STA-3690). Turn it on only for a child that must never shrink,
   * such as a fixed-width chart. Native layout has no automatic minimum size, so React Native ignores it.
   */
  readonly isContentSized?: boolean | undefined;
}
