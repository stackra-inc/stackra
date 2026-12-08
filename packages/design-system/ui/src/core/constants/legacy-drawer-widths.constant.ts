/**
 * Stackra file contract:
 * Purpose: `LEGACY_DRAWER_WIDTHS`, the steps of the old scale of the drawers addressed by the URL (560, 760 and 1040
 *          px), each with the nearest step of the new scale it is read back as (640, 640 and 960), so a width
 *          remembered on an old step follows the new scale.
 * Boundary: data only; `parseDrawerWidths` reads it. A width dragged between the old steps stays as it was. It goes
 *           with the deprecated sizes in the next minor release.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-08 (the remembered width follows the 400, 640 and 960 scale, STA-3811).
 */

/** The new step each old step of a remembered width is read back as, by its pixels. */
export const LEGACY_DRAWER_WIDTHS: Readonly<Record<number, number>> = Object.freeze({
  560: 640,
  760: 640,
  1040: 960,
});
