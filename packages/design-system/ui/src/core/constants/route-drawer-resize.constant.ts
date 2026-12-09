/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_RESIZE`, the limits of a resized drawer, in pixels: it goes from 400 (`minWidth`, the narrow
 *          step) to 1280 (`maxWidth`), keeps a 64 px strip of the page beside it (`pageStrip`: the 8 px insets and a
 *          48 px edge of page), and a width dragged within 40 px of a step lands on it (`snapDistance`).
 * Boundary: data only; the width functions (`clampDrawerWidth`, `drawerMaxWidthOf`, `parseDrawerWidths`) and the resize
 *           edge's `Splitter` read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (resize to 1280, a 40 px snap); owner ruling 2026-12-08 (the
 *          resize follows the 400, 640 and 960 scale, STA-3811).
 */

/** The limits of a resized drawer. */
export const ROUTE_DRAWER_RESIZE = Object.freeze({
  minWidth: 400,
  maxWidth: 1280,
  pageStrip: 64,
  snapDistance: 40,
});
