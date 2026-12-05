/**
 * Stackra file contract:
 * Purpose: `MATERIAL_LEVELS`, ADR 0320's material levels: text on a level keeps at least the regular fill's share of
 *          the surface behind it, so its contrast holds over the light ambient tints; the thin level is for chrome
 *          without reading text. The stackra theme uses them as they are; the Strata theme draws the same levels flat
 *          (no rim, no specular, no inner depth) by replacing only those fields.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0320 (as amended 2026-10-31); ADR 0537 (the plan's "material rim and specular 0").
 */
import type { ThemeMaterials } from "#contracts/types/theme-materials.type";

/** The six levels, thinnest first, then the two glass layers. */
export const MATERIAL_LEVELS: ThemeMaterials["levels"] = {
  // Glyphs over art only, never body text.
  "ultra-thin": {
    fill: { light: 0.4, dark: 0.45 },
    blur: "8px",
    saturation: 1.8,
    edge: { light: 0.08, dark: 0.1 },
    rim: { light: 0.5, dark: 0.06 },
    vibrancy: ["glyph"],
  },
  thin: {
    fill: { light: 0.6, dark: 0.62 },
    blur: "12px",
    saturation: 1.6,
    // No reading text (ADR 0320): foreground falls to 3:1 over white in dark liquid.
    vibrancy: ["glyph"],
  },
  regular: {
    fill: { light: 0.78, dark: 0.8 },
    blur: "20px",
    saturation: 1.6,
    elevation: "raised",
    vibrancy: ["primary", "glyph"],
  },
  thick: {
    fill: { light: 0.9, dark: 0.92 },
    blur: "28px",
    saturation: 1.4,
    elevation: "raised",
    vibrancy: ["primary", "secondary", "tertiary", "glyph"],
  },
  // The functional layer: the regular fill (so its 4.5:1 proof carries over) with the rim, the specular, the
  // inner depth and the floating shadow.
  glass: {
    fill: { light: 0.78, dark: 0.8 },
    blur: "24px",
    saturation: 1.8,
    tint: 0.04,
    brightness: 1.04,
    edge: { light: 0.08, dark: 0.14 },
    rim: { light: 0.8, dark: 0.12 },
    specular: 0.35,
    innerDepth: { y: "1px", blur: "2px", alpha: { light: 0.04, dark: 0.2 } },
    elevation: "floating",
    vibrancy: ["primary", "glyph"],
  },
  // Controls over media, always over the black dim; the floors (0.50 glyphs, 0.55 labels) raise Apple's 0.35.
  "glass-clear": {
    fill: { light: 0, dark: 0 },
    blur: "6px",
    saturation: 1.8,
    tintSource: "none",
    edge: { light: 0.14, dark: 0.14 },
    rim: { light: 0.4, dark: 0.4 },
    specular: 0.35,
    dim: 0.35,
    vibrancy: ["glyph", "on-media"],
  },
};
