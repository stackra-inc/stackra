/**
 * Stackra file contract:
 * Purpose: `THEME_STATUS_COLOURS`, the success, warning and danger roles and their labels, which the stackra and Strata
 *          themes share at one value (ADR 0537 leaves the status colours at the stackra theme's). Each theme spreads it
 *          into `colors` after its accent, where the roles always stood.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0340 (decision 4); ADR 0537 (decision 10).
 */
import type { ThemeColors } from "#contracts/types/theme-colors.type";
import { oklchColour } from "#core/functions/oklch-colour.function";

/** The label on a status fill: white in light, ink in dark. */
const ON_STATUS = oklchColour("oklch(1 0 0)", "oklch(0.158 0.005 248)");

/** The three status roles, each followed by its label. */
export const THEME_STATUS_COLOURS: Pick<
  ThemeColors,
  | "success"
  | "success-foreground"
  | "warning"
  | "warning-foreground"
  | "danger"
  | "danger-foreground"
> = {
  success: oklchColour("oklch(0.5 0.13 135)", "oklch(0.72 0.15 135)"),
  "success-foreground": ON_STATUS,
  warning: oklchColour("oklch(0.55 0.15 47)", "oklch(0.72 0.17 47)"),
  "warning-foreground": ON_STATUS,
  danger: oklchColour("oklch(0.45 0.17 24)", "oklch(0.66 0.2 22)"),
  "danger-foreground": ON_STATUS,
};
