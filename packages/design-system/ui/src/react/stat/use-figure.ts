/**
 * Stackra file contract:
 * Purpose: `useFigure`, the text and the widths of a `Stat`'s or `Kpi`'s figure inside a `KpiGroup` band: a string with a
 *          line break allowed between its currency and its amount, a number as it is written in the provider's locale;
 *          both with the widths in em that fit the figure to its tile.
 * Boundary: reads the `DesignSystemProvider`'s locale and the i18n digits setting like `Stat` does; no layout is read.
 *           Outside a band (`inBand` false) it works nothing out: the text is the value as given, so a figure outside a
 *           band is drawn as it always was. A value that is neither a string nor a number is given back as it is.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0307 (decision 15); STA-3065.
 */
import { formatNumber } from "@stackra/i18n";
import { useNumerals } from "@stackra/i18n/react";
import { use } from "react";

import { figureOf } from "#core/functions/figure-of.function";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";

/** The figure's text (a string value; a number is drawn by `NumberTicker`) and its widths in em. */
export function useFigure(
  value: number | string,
  inBand: boolean,
): {
  readonly text: number | string | undefined;
  readonly whole: number;
  readonly run: number;
} {
  const locale =
    use(DesignSystemContext)?.locale ?? new Intl.NumberFormat().resolvedOptions().locale;
  const numerals = useNumerals();
  if (!inBand) return { text: typeof value === "number" ? undefined : value, whole: 1, run: 1 };
  const { text, whole, run } = figureOf(
    typeof value === "number" ? formatNumber(value, locale, undefined, numerals) : value,
  );
  if (typeof value === "number") return { text: undefined, whole, run };
  return { text: typeof value === "string" ? text : value, whole, run };
}
