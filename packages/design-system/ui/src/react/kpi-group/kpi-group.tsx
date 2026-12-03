/**
 * Stackra file contract:
 * Purpose: the web `KpiGroup`: a dashboard band of KPIs on one card, named as a group. Two to a row; from the card's
 *           own 36rem width (a container query, so a narrow column or preview keeps two to a row) one row with
 *           dividers when the tiles' minimum widths fit in it, and fewer to a row when they add up to more than the
 *           band.
 * Boundary: layout only; dividers use logical borders, so the band reads the same in Arabic. The tiles are a
 *            wrapping row, not equal columns, so a tile is never narrower than its figure: each `Stat` or `Kpi` in
 *            the band says the width its figure needs (it knows it is in a band through `KpiBandContext`), and a row
 *            that cannot give every tile that wraps to fewer to a row, for the band that needs it only. This is the
 *            Band of ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119, owner): one row when the tiles fit at
 *            their minimum widths, further rows when they do not, and no figure cut. The widths a figure declares are
 *            estimates for Geist; with another font loaded a figure can be wider than the room it was given. A divider
 *            sits on every tile after the first; the one that starts a wrapped row falls outside the clipped band and
 *            is not seen. The card root carries `data-kpi-group` (a presence attribute) and keeps HeroUI's own
 *            `card` slot, which consumers' styles and tests read; the wrapping row of tiles is marked
 *            `data-slot="kpi-group"`. A theme selects `.card[data-kpi-group]` for the surface and
 *            `[data-slot="kpi-group"] > * + *` for the dividers.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0307 (decision 18: the Band place, as amended on 2026-12-03,
 *          STA-3119); STA-1371; STA-3065; ADR 0537 (the hooks the line look selects); STA-3193.
 */
import { cn } from "@heroui/react";
import { Children, type ReactElement } from "react";

import { Card } from "#react/card/card";
import { KpiBandContext } from "#react/kpi-group/kpi-band-context";
import type { KpiGroupProps } from "#react/kpi-group/kpi-group.props";

/**
 * A tile: half the row (two to a row), from `@xl` a share of the one row. It has no `min-w-0` on purpose: the least
 * width it may shrink to is the one its figure asks for. `max-w-full` holds a tile to the band only while that least
 * width fits in the band: when a figure at 1rem is wider than the band itself (a 10.5em figure at a 32px root font in
 * a 342px band), its minimum width overrides `max-w-full`, the tile runs past the band, and the band's sideways clip
 * hides the digits at its end edge. Nothing in this change prevents that.
 */
const TILE = "max-w-full basis-1/2 px-4 @xl:grow @xl:basis-0";

/** A band of KPIs. */
export function KpiGroup({ children, label, className }: KpiGroupProps): ReactElement {
  return (
    // A block, like Kpi's: a size container as the card's flex item is laid out again on every measuring pass.
    <Card
      role="group"
      aria-label={label}
      data-kpi-group=""
      className={["block p-0", className].filter(Boolean).join(" ")}
    >
      <div className="@container overflow-x-clip">
        {/* The 1px pull to the start puts the divider of a wrapped row's first tile outside the clip. */}
        <div data-slot="kpi-group" className="flex flex-wrap gap-y-4 py-4 @xl:-ms-px">
          <KpiBandContext value>
            {Children.map(Children.toArray(children), (child, index) => (
              <div className={cn(TILE, index > 0 && "@xl:border-s @xl:border-separator")}>
                {child}
              </div>
            ))}
          </KpiBandContext>
        </div>
      </div>
    </Card>
  );
}
