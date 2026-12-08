/**
 * Stackra file contract:
 * Purpose: `DRAWER_STRIP_WIDTH`, how much of each layer under the top drawer of a stack shows: a 28 px strip on its
 *          exposed edge that names it and goes back to it.
 * Boundary: data only; `stackedDrawerWidth` and the widths of a stack's layers read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3811 (the strips of the layers below).
 */

/** The width of a lower layer's strip, in pixels. */
export const DRAWER_STRIP_WIDTH = 28;
