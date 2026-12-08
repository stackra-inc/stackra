/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_RESIZE`, the limits of a resized drawer, in pixels: it goes from 480 (`minWidth`) to 1280
 *          (`maxWidth`), keeps a 64 px strip of the page beside it (`pageStrip`: the 8 px insets and a 48 px edge of
 *          page), and a width let go within 40 px of a size snaps to it (`snapDistance`).
 * Boundary: data only; the width functions (`clampDrawerWidth`, `snapDrawerWidth`, `nextDrawerWidth`) read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (resize from 480 to 1280, a 40 px snap).
 */

/** The limits of a resized drawer. */
export const ROUTE_DRAWER_RESIZE = Object.freeze({
  minWidth: 480,
  maxWidth: 1280,
  pageStrip: 64,
  snapDistance: 40,
});
