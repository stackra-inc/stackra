---
"@stackra/ui": patch
---

A figure in a `KpiGroup` band is never split, cut or run over its neighbour (STA-3065). `AED 4,106,489.85` used to run
under the next tile: a figure's size stepped down by its tile's width alone, whatever the figure's length, and the equal
columns of the one row (from the card's 36rem) were narrower than a long figure at its smallest size.

Inside a band, `Stat` now also sizes its figure by its own length. From the step its tile allows it steps down to fit all
of the text on one line, then to 1.25rem with a break after the currency, then, only if the amount itself will not fit,
down to 1rem. The no-break space that separates a currency code (three capitals) or symbol from its amount (`Intl` writes
it so) becomes an ordinary space, so that is the one place a figure breaks; any other no-break space (`3 of 5`,
`98,4 %`, a group separator) stays, and nothing inside an amount is ever broken. There is no ellipsis and no title. The
widths are estimates for Geist, so with another font loaded a figure can be wider than the room it was sized for.

Inside a `KpiGroup`, a `Stat` or `Kpi` declares the width its figure needs (through a new `KpiBandContext`, not a selector
into its markup). The band is a wrapping row: two to a row below the card's 36rem; from it, one row when the tiles'
minimum widths fit, and when they add up to more than the band it wraps to fewer to a row (for example six tiles of
`AED 4,106,489.85` in a 720px band are a row of five and one alone). The divider of a tile that starts a wrapped row is
not seen. This is the Band of ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119, owner): one row when the tiles
fit at their minimum widths, further rows when they do not, and no figure cut, split or scrolled out of view (but see the
one limit below).

One limit remains: when a figure at 1rem is wider than the band itself (for example a 10.5em figure at a 32px root font in
a 342px band), the tile's minimum width overrides its `max-w-full`, the tile runs past the band, and the band's sideways
clip hides digits at its end edge.

Outside a band nothing changes: `Stat` and `Kpi` keep their classes, line height, step sizes and text (including a
no-break space), and a missing value still renders nothing. The `Kpi` icon tile is unchanged.
