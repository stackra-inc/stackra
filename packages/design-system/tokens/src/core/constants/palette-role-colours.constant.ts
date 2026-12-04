/**
 * Stackra file contract:
 * Purpose: `PALETTE_ROLE_COLOURS`, the tail of both themes' palette, which ADR 0537 leaves at the stackra theme's
 *          values: the signal and its label, the strong amber, the warning hover, the environment banners, the chart
 *          set and the Tamo family. The stackra and Strata themes spread this one block last in `palette`.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decisions 4, 8 and 9); ADR 0280 (the environment banners); ADR 0507 (the Tamo family);
 *                     ADR 0537 (decision 2).
 */
import type { Theme } from "#contracts/types/theme.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** Ink in light, paper in dark: the signal itself (the stackra theme's foreground). */
const SIGNAL = oklchColour("oklch(0.158 0.005 248)", "oklch(0.972 0.004 122)");
/** Paper in light, ink in dark: the label on the signal. */
const ON_SIGNAL = oklchColour("oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)");
/** The label on a banner fill: white in light, ink in dark (the status colours' label). */
const ON_BANNER = oklchColour("oklch(1 0 0)", "oklch(0.158 0.005 248)");

/** The signal, the amber and warning steps, the banners, the chart set and Tamo, in palette order. */
export const PALETTE_ROLE_COLOURS: Theme["palette"] = {
  signal: SIGNAL,
  "signal-foreground": ON_SIGNAL,
  // ADR 0340 decision 8: amber that stands 3:1 off the page in each scheme, under a neutral name (was `cursor`;
  // TOKEN_PATH_ALIASES maps the old path).
  "amber-strong": oklchColour("oklch(0.47 0.095 75)", "oklch(0.83 0.15 82)"),
  // ADR 0340 decision 4: HeroUI's own warning hover mixes 10% white into the light warning, which leaves its white
  // text at 4.22:1; this step goes 0.05 darker in both schemes, as the accent's hover does (6.38:1 and 6.10:1).
  "warning-hover": oklchColour("oklch(0.5 0.15 47)", "oklch(0.67 0.17 47)"),
  // ADR 0340 decision 9: the environment banners of ADR 0280, which a brand above may lock. Each sits at the status
  // colours' lightness with their label, and 25 degrees or more from danger, warning, success and the accent.
  "banner-sandbox": oklchColour("oklch(0.5 0.08 190)", "oklch(0.72 0.11 190)"),
  "banner-sandbox-foreground": ON_BANNER,
  "banner-staging": oklchColour("oklch(0.5 0.16 300)", "oklch(0.72 0.13 300)"),
  "banner-staging-foreground": ON_BANNER,
  "banner-acting-as": oklchColour("oklch(0.5 0.17 350)", "oklch(0.72 0.15 350)"),
  "banner-acting-as-foreground": ON_BANNER,
  // ADR 0340 decision 9: a categorical chart set at 3:1 or more against the surface in both schemes, so a product
  // accent never pushes a chart under it. Neighbours step in lightness as well as hue (blue mid, teal light, violet
  // dark, orange light, pink mid), so the set stays apart under protan, deutan and tritan vision: the closest pair
  // keeps an OKLab distance of 0.09 or more in both schemes. Read by @stackra/ui's charts as `var(--chart-<n>)`.
  "chart-1": oklchColour("oklch(0.5 0.13 252)", "oklch(0.7 0.12 252)"),
  "chart-2": oklchColour("oklch(0.64 0.11 185)", "oklch(0.86 0.11 185)"),
  "chart-3": oklchColour("oklch(0.4 0.15 300)", "oklch(0.6 0.17 300)"),
  "chart-4": oklchColour("oklch(0.65 0.15 55)", "oklch(0.8 0.14 60)"),
  "chart-5": oklchColour("oklch(0.54 0.18 355)", "oklch(0.68 0.17 355)"),
  // ADR 0507, the tamo family: Tamo's glow, its working shimmer and its mark, seeded from figentra/brand
  // brands/tamo/tokens/color.json (palette mist-200, tamo, deep, paper; character eyes and dark name). Read by
  // @stackra/ui's Tamo parts as `var(--tamo-*)`; a tenant theme layer may override them (white-label).
  "tamo-glow-start": oklchColour("oklch(0.915 0.04 188.7)", "oklch(0.423 0.073 192.1)"),
  "tamo-glow-mid": oklchColour("oklch(0.661 0.114 191.8)", "oklch(0.661 0.114 191.8)"),
  "tamo-glow-end": oklchColour("oklch(0.423 0.073 192.1)", "oklch(0.756 0.116 191.4)"),
  "tamo-shimmer": oklchColour("oklch(0.986 0.008 186.9)", "oklch(0.756 0.116 191.4)"),
  "tamo-mark": oklchColour("oklch(0.661 0.114 191.8)", "oklch(0.661 0.114 191.8)"),
  "tamo-mark-eyes": oklchColour("oklch(0.229 0.03 191.6)", "oklch(0.229 0.03 191.6)"),
  "tamo-name": oklchColour("oklch(0.423 0.073 192.1)", "oklch(0.756 0.116 191.4)"),
};
