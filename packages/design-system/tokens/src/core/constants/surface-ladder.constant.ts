/**
 * Stackra file contract:
 * Purpose: `SURFACE_LADDER`, the default surface ladder every theme gets when it sets no `surfaces` (STA-3748): the
 *          ground is the theme's `background`, a surface's edge its `border`, the hairline its `separator`, and a
 *          chosen or pressed row the theme's own `selection` region (the accent's soft tone in the stackra theme, a
 *          neutral step in Strata), with a hovered row 45% of it mixed into the surface.
 * Boundary: data only. Every value names a colour the theme already paints, so adding the ladder changes no colour on
 *           any screen; a product theme overrides a rung by setting `surfaces` (its accent and marks flow through).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the surface ladder as a theme default).
 */
import type { ThemeSurfaces } from "#contracts/types/theme-surfaces.type";

/** The ladder by default: aliases of the theme's own roles and regions. */
export const SURFACE_LADDER: ThemeSurfaces = Object.freeze({
  ground: "background",
  edge: "border",
  hairline: "separator",
  // A tint of the surface, never a third grey: the chosen row's colour, 45% of it.
  rowHover: Object.freeze({ from: "selection", share: 45, with: "surface" }),
  rowSelected: "selection",
  rowPressed: "selection",
});
