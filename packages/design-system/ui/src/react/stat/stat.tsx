/**
 * Stackra file contract:
 * Purpose: the web `Stat`: one headline figure with its label above and an optional badge beside it, for a dashboard
 *          tile or a widget (`<Stat label="Points" value={1200} badge="Gold" />`), drawn with the design system's
 *          `Text` and `Chip`; with the KPI extras a trend chip, the previous period's figure (the trend worked out from it
 *          when none is given), an area sparkline, a target bar and a drill-down.
 * Boundary: no HeroUI component of its own (HeroUI v3 has no stat); the label is read before the figure. Inside a
 *            `KpiGroup` band (through `KpiBandContext`) the figure is never cut, ellipsed or broken inside an
 *            amount: it steps down in size as its tile narrows (by the tile's width and by the figure's own length)
 *            and breaks only at the space after a currency, and the tile declares the width its figure needs, so the
 *            band's row gives it that or wraps it (the widths are estimates for Geist, so with another font loaded a
 *            figure can be wider than its room). Outside a band it is drawn exactly as it was (its steps, its text,
 *            its classes). A number is formatted in the `DesignSystemProvider`'s locale and the i18n digits setting
 *            (`useNumerals`), or the browser's without one. A drill-down makes the whole tile one button; a number
 *            counts up with `NumberTicker` at the motion level in force (still under `none`). The label carries
 *            `data-stat-part="label"` beside HeroUI Typography's own `data-slot="typography"`, which it keeps so a
 *            caller's selector still matches, and the figure `data-slot="stat-value"`, so a theme can restyle them
 *            without a fragile selector.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0307 (decision 15); owner decision 6 of STA-350
 *          (thin wrappers); STA-3065; ADR 0537 (the hooks the line look selects); STA-3193.
 */
import { formatNumber } from "@stackra/i18n";
import { useNumerals } from "@stackra/i18n/react";
import { type CSSProperties, type ReactElement, use, useId } from "react";
import { Button as AriaButton } from "react-aria-components";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { changeOf } from "#core/functions/change-of.function";
import { Chip } from "#react/chip/chip";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { useUiText } from "#react/hooks/use-ui-text";
import { KpiBandContext } from "#react/kpi-group/kpi-band-context";
import { TrendChip } from "#react/kpi/trend-chip";
import { NumberTicker } from "#react/number-ticker/number-ticker";
import { ProgressBar } from "#react/progress-bar/progress-bar";
import { Sparkline } from "#react/sparkline/sparkline";
import { useFigure } from "#react/stat/use-figure";
import { Text } from "#react/text/text";
import type { StatProps } from "#react/stat/stat.props";

/**
 * The figure's size inside a `KpiGroup` band: the step its tile's width allows (the large size from 10rem, the
 * middle from 8rem, else the small), then smaller still when the figure's own width does not fit that step.
 * `--figure-whole` and `--figure-run` are the widths in em of the whole text and of its widest piece (`figureOf`);
 * `100cqw` is the width of the size container below. The text is set at the largest size under the step at which all
 * of it is on one line; if that is under 1.25rem it is set at 1.25rem, broken after its currency, unless even its
 * widest piece will not fit, and then it is set smaller to fit it, down to 1rem, never less. The line breaks only at
 * a space: no break inside an amount.
 */
const BAND_FIGURE =
  "font-semibold tabular-nums leading-[1.3] [--figure-step:1.25rem] @[8rem]:[--figure-step:1.5rem] @[10rem]:[--figure-step:var(--text-metric)] @[10rem]:tracking-(--text-metric--letter-spacing) [font-size:max(1rem,min(var(--figure-step),max(calc(100cqw/var(--figure-whole)),min(1.25rem,calc(100cqw/var(--figure-run))))))]";

/** The figure's classes outside a band, exactly as they were before the band fitted its figures. */
const FIGURE =
  "text-xl font-semibold tabular-nums @[8rem]:text-2xl @[10rem]:text-(length:--text-metric) @[10rem]:tracking-(--text-metric--letter-spacing)";

/** A labelled headline figure. */
export function Stat({
  label,
  value,
  badge,
  trend,
  previousValue,
  better,
  comparison,
  sparkline,
  target,
  onPress,
  pressLabel,
}: StatProps): ReactElement {
  const locale =
    use(DesignSystemContext)?.locale ?? new Intl.NumberFormat().resolvedOptions().locale;
  const numerals = useNumerals();
  const t = useUiText();
  const hintId = useId();
  const format = (figure: number) => formatNumber(figure, locale, undefined, numerals);
  const name = typeof label === "string" ? label : "";
  const change = trend ?? changeOf(value, previousValue);
  const inBand = use(KpiBandContext);
  const figure = useFigure(value, inBand);
  const body = (
    // A container, so the figure steps down a size in a narrow tile instead of running past its edge. A container
    // takes no width from its content, so it fills its slot: in a row it would otherwise shrink to nothing and the
    // figure run out of it. In a band it says what it needs (`min-w`: its figure's widest piece at the smallest size,
    // 1rem, and at least a trend chip, 3.25rem), so the row gives the tile that much or wraps it. Outside a band
    // nothing of this applies: the container, the figure's size and its text are what they were.
    <div
      className={
        inBand
          ? "@container flex w-full flex-col gap-1 text-start min-w-[max(3.25rem,calc(var(--figure-run)*1rem))]"
          : "@container flex w-full flex-col gap-1 text-start"
      }
      style={
        inBand
          ? ({ "--figure-whole": figure.whole, "--figure-run": figure.run } as CSSProperties)
          : undefined
      }
    >
      {/* `data-stat-part`, not `data-slot`: HeroUI's Text keeps its own `typography` slot, which callers may select. */}
      <Text type="small" tone="muted" data-stat-part="label">
        {label}
      </Text>
      <div className="flex flex-wrap items-center gap-2">
        <span data-slot="stat-value" className={inBand ? BAND_FIGURE : FIGURE}>
          {typeof value === "number" ? <NumberTicker value={value} /> : figure.text}
        </span>
        {badge ? <Chip size="sm">{badge}</Chip> : null}
        {change === undefined ? null : (
          <TrendChip value={change} better={better} comparison={comparison} />
        )}
      </div>
      {previousValue === undefined ? null : (
        <Text type="small" tone="muted" className="tabular-nums">
          {t(UI_KEYS.ui.stat.previous, { value: format(previousValue) })}
        </Text>
      )}
      {sparkline && sparkline.length > 1 ? (
        <Sparkline
          data={sparkline}
          kind="area"
          color="chart-ramp-2"
          height={36}
          label={name}
          className="mt-1"
        />
      ) : null}
      {target !== undefined && typeof value === "number" ? (
        <ProgressBar
          size="sm"
          value={Math.min(value, target)}
          maxValue={target}
          label={t(UI_KEYS.ui.stat.target, { value: format(target) })}
          isLabelVisible
          className="mt-1"
        />
      ) : null}
    </div>
  );
  if (!onPress) return body;
  return (
    // Named by what it shows (WCAG 2.5.3, label in name: a voice user says what they see), described by what it does.
    <AriaButton
      onPress={onPress}
      {...(pressLabel || name ? { "aria-describedby": hintId } : {})}
      className="-m-2 block w-[calc(100%+1rem)] cursor-pointer rounded-[var(--radius-control)] p-2 outline-none hover:bg-default/40 focus-visible:ring-2 focus-visible:ring-focus"
    >
      {body}
      {pressLabel || name ? (
        <span id={hintId} hidden>
          {pressLabel ?? t(UI_KEYS.ui.stat.drill_down, { label: name })}
        </span>
      ) : null}
    </AriaButton>
  );
}
