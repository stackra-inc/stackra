/**
 * Stackra file contract:
 * Purpose: `HeatScale`, the "Less ▢▢▢▢▢ More" key under a web heatmap or calendar heatmap.
 * Boundary: decorative for assistive technology (the data table carries the values); laid out with flex, so it
 *           follows the reading direction. The two words are the chart's `lessLabel` / `moreLabel` when the caller
 *           passes them, else the `ui` catalogue's words in the active locale (STA-3457).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-1371.
 */
import type { ReactElement } from "react";

import type { ChartColor } from "#contracts/enums/chart-color.enum";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { heatShadeOf } from "#react/chart/heat-shade-of.function";
import { useUiText } from "#react/hooks/use-ui-text";

/** The five shades between "Less" and "More". */
export function HeatScale({
  color,
  lessLabel,
  moreLabel,
}: {
  /** The colour the five shades are mixed from. */
  readonly color: ChartColor;
  /** The caller's word for the light end; the catalogue's `chart.less` when omitted. */
  readonly lessLabel?: string | undefined;
  /** The caller's word for the dark end; the catalogue's `chart.more` when omitted. */
  readonly moreLabel?: string | undefined;
}): ReactElement {
  const t = useUiText();
  return (
    <div aria-hidden="true" className="flex items-center justify-end gap-1 text-xs text-muted">
      <span className="me-1">{lessLabel ?? t(UI_KEYS.ui.chart.less)}</span>
      {[0, 1, 2, 3, 4].map((level) => (
        <span
          key={level}
          className="size-3 rounded-[var(--radius-control-inner)]"
          style={{ backgroundColor: heatShadeOf(level, color) }}
        />
      ))}
      <span className="ms-1">{moreLabel ?? t(UI_KEYS.ui.chart.more)}</span>
    </div>
  );
}
