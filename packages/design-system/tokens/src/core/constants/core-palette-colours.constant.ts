/**
 * Stackra file contract:
 * Purpose: `CORE_PALETTE_COLOURS`, the champagne core of ADR 0520 (brand rules §39): `core` for large display text and
 *          art only (3:1 on the page), `core-strong` for small text, fills and focus, its hover, pressed and soft steps,
 *          and its label. The six roles are never retuned, so the stackra and Strata themes spread this one block.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0520 (the champagne core, never retuned); ADR 0537 (decision 2: Strata keeps it).
 */
import type { ColorToken } from "#contracts/types/color-token.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** The six core roles, typed by name so a theme can read one (Strata's focus is `core-strong`). */
export const CORE_PALETTE_COLOURS: Readonly<
  Record<
    "core" | "core-strong" | "core-hover" | "core-pressed" | "core-soft" | "core-foreground",
    ColorToken
  >
> = {
  core: oklchColour("oklch(0.63 0.085 85)", "oklch(0.88 0.055 96)"),
  "core-strong": oklchColour("oklch(0.41 0.08 85)", "oklch(0.88 0.055 96)"),
  "core-hover": oklchColour("oklch(0.37 0.074 85)", "oklch(0.83 0.055 96)"),
  "core-pressed": oklchColour("oklch(0.33 0.066 85)", "oklch(0.78 0.052 96)"),
  "core-soft": oklchColour("oklch(0.95 0.02 85)", "oklch(0.29 0.02 96)"),
  // Paper in light, ink in dark: the label on every core fill step.
  "core-foreground": oklchColour("oklch(0.972 0.004 122)", "oklch(0.158 0.005 248)"),
};
