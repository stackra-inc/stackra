/**
 * Stackra file contract:
 * Purpose: `BRAND_PALETTE_COLOURS`, the head of both themes' palette: the brand amber, ink, paper and white, the steel
 *          and its deep step, the tile, its line and ink, the graphite ramp, and the steel accent's hover and pressed
 *          steps (ADR 0463). ADR 0537 keeps them all at the stackra theme's values, so the stackra and Strata themes
 *          spread this one block first in `palette`.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0463 (the steel accent's steps); ADR 0537 (decision 2).
 */
import type { Theme } from "#contracts/types/theme.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** White, the light segment and the solid white swatch. */
const WHITE = "oklch(1 0 0)";
/** Graphite 700, also the stackra theme's dark segment. */
const GRAPHITE_700 = "oklch(0.38 0.009 248)";
/** Ink, the brand's darkest neutral. */
const INK = "oklch(0.158 0.005 248)";
/** Paper, the brand's warm light neutral. */
const PAPER = "oklch(0.972 0.004 122)";

/** The brand swatches and the steel accent's two state steps, in the order both palettes list them. */
export const BRAND_PALETTE_COLOURS: Theme["palette"] = {
  amber: oklchColour("oklch(0.83 0.15 82)", "oklch(0.83 0.15 82)"),
  ink: oklchColour(INK, INK),
  paper: oklchColour(PAPER, PAPER),
  white: oklchColour(WHITE, WHITE),
  steel: oklchColour("oklch(0.931 0.012 248)", "oklch(0.931 0.012 248)"),
  "steel-deep": oklchColour("oklch(0.24 0.015 248.4)", "oklch(0.24 0.015 248.4)"),
  "stk-tile": oklchColour("oklch(1 0 89.9)", "oklch(0.234 0.007 258.4)"),
  "stk-tile-line": oklchColour("oklch(0.839 0.007 124.5)", "oklch(0.35 0.009 248.1)"),
  "stk-ink": oklchColour("oklch(0.24 0.015 248.4)", "oklch(0.931 0.012 248)"),
  "graphite-100": oklchColour("oklch(0.925 0.006 248)", "oklch(0.925 0.006 248)"),
  "graphite-200": oklchColour("oklch(0.87 0.007 248)", "oklch(0.87 0.007 248)"),
  "graphite-300": oklchColour("oklch(0.8 0.008 248)", "oklch(0.8 0.008 248)"),
  "graphite-700": oklchColour(GRAPHITE_700, GRAPHITE_700),
  "graphite-800": oklchColour("oklch(0.3 0.009 248)", "oklch(0.3 0.009 248)"),
  "graphite-900": oklchColour("oklch(0.265 0.008 248)", "oklch(0.265 0.008 248)"),
  "accent-hover": oklchColour("oklch(0.5 0.03 252)", "oklch(0.72 0.03 252)"),
  "accent-pressed": oklchColour("oklch(0.45 0.03 252)", "oklch(0.67 0.03 252)"),
};
