/**
 * Stackra file contract:
 * Purpose: the native `Cluster`: items in a row that wraps onto the next line when it runs out of room, with an even
 *          gap.
 * Boundary: a plain `View`; React Native lays a row from the start side, so it mirrors in right-to-left. Passes every
 *           `View` prop through.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-1371 (wave C); STA-3690 (`isSingleLine`).
 */
import type { ReactElement } from "react";
import { View } from "react-native";

import { SPACE_GAP_CLASS } from "#core/constants/space-gap-class.constant";
import type { ClusterProps } from "#native/layout/cluster.props";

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
  // Yoga has no automatic minimum size (an item may already shrink below its content), so there is nothing to opt
  // out of on native; taken off the props so it never reaches the View (STA-3690).
  isContentSized: _isContentSized,
  className,
  ...rest
}: ClusterProps): ReactElement {
  return (
    <View
      {...rest}
      className={[
        // Wraps by default; one line only when asked (STA-3690).
        isSingleLine ? "flex-row flex-nowrap" : "flex-row flex-wrap",
        SPACE_GAP_CLASS[gap],
        ALIGN[align],
        JUSTIFY[justify],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </View>
  );
}
