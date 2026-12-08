/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_WIDTHS_KEY`, the browser storage key the remembered drawer widths live under, one entry per
 *          kind of drawer (`{ "invoice": 820 }`).
 * Boundary: data only; `useDrawerWidth` reads and writes the entry. A width equal to the size the drawer opens at is
 *           not stored.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer).
 */

/** The storage key of the remembered drawer widths. */
export const ROUTE_DRAWER_WIDTHS_KEY = "stackra.ui.route-drawer.widths";
