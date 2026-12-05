/**
 * Stackra file contract:
 * Purpose: the web `Kpi`: a `Stat` (trend, sparkline, target and drill-down included) on its own card, with an
 *          optional icon in a soft tile at the start.
 * Boundary: composition only; the figure's formatting is `Stat`'s. In a `KpiGroup` band the card declares the width its
 *           figure needs (the band's row gives it that or wraps it), as `Stat` does.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0307 (decisions 15 and 18); STA-1371; STA-3065.
 */
import { type CSSProperties, type ReactElement, use } from "react";

import { Card } from "#react/card/card";
import { Icon } from "#react/icon/icon";
import { KpiBandContext } from "#react/kpi-group/kpi-band-context";
import type { KpiProps } from "#react/kpi/kpi.props";
import { Stat } from "#react/stat/stat";
import { useFigure } from "#react/stat/use-figure";

/** A key performance indicator tile. */
export function Kpi({ icon, className, ...stat }: KpiProps): ReactElement {
  const inBand = use(KpiBandContext);
  const figure = useFigure(stat.value, inBand);
  return (
    // A block, not the card's flex column: its one child is a size container, and a flex item that is one is laid out
    // again for each of the column's measuring passes, nested Stat container and all, which stalled pages of KPIs
    // for seconds.
    <Card className={["block min-w-0", className].filter(Boolean).join(" ")}>
      {/* A narrow tile puts the icon above the figure, so the figure keeps the tile's whole width. In a band the card
          says what its figure needs, as `Stat` does (a container takes no width from its content): the figure, and at
          least a trend chip (3.25rem). With an icon and a figure of more than 10em, the icon's 3rem is added in full (a
          13rem card would leave the figure beside the icon under its width). Outside a band the card is as it was. */}
      <div
        className={
          inBand
            ? icon
              ? "@container min-w-[max(3.25rem,calc(var(--figure-run)*1rem+clamp(0rem,calc((var(--figure-run)-10)*1000rem),3rem)))]"
              : "@container min-w-[max(3.25rem,calc(var(--figure-run)*1rem))]"
            : "@container"
        }
        style={inBand ? ({ "--figure-run": figure.run } as CSSProperties) : undefined}
      >
        <div className="flex flex-col gap-3 @[13rem]:flex-row @[13rem]:items-start">
          {icon ? (
            <span
              aria-hidden
              className="flex size-(--size-icon-tile) shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-accent-soft text-accent"
            >
              <Icon name={icon} size="sm" />
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <Stat {...stat} />
          </div>
        </div>
      </div>
    </Card>
  );
}
