/**
 * Stackra file contract:
 * Purpose: `BASE_TYPE_SCALE`, Tailwind v4's own type scale as both themes set it, so the utilities every component
 *          draws (`text-sm`, `font-medium`, `tracking-tight`) read the theme; `3xs`, `2xs` and `code` are the small steps
 *          charts, badges and code frames used to hard-code. Only the `metric` step differs between the stackra and
 *          Strata themes, so each adds its own `metric` at the end of `sizes`.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0501 (tokens v2); ADR 0537 (decision 4).
 */
import type { ThemeTypeScale } from "#contracts/types/theme-type-scale.type";

/** The scale without `metric`: sizes, weights, tracking, leading, the numeric variant and the Arabic adjustment. */
export const BASE_TYPE_SCALE: ThemeTypeScale = {
  sizes: {
    "3xs": { size: "0.625rem", lineHeight: "1.4" },
    "2xs": { size: "0.6875rem", lineHeight: "1.4" },
    xs: { size: "0.75rem", lineHeight: "1.3333" },
    code: { size: "0.8125rem", lineHeight: "1.5" },
    sm: { size: "0.875rem", lineHeight: "1.4286" },
    base: { size: "1rem", lineHeight: "1.5" },
    lg: { size: "1.125rem", lineHeight: "1.5556" },
    xl: { size: "1.25rem", lineHeight: "1.4" },
    "2xl": { size: "1.5rem", lineHeight: "1.3333" },
    "3xl": { size: "1.875rem", lineHeight: "1.2" },
    "4xl": { size: "2.25rem", lineHeight: "1.1111" },
    "5xl": { size: "3rem", lineHeight: "1" },
    "6xl": { size: "3.75rem", lineHeight: "1" },
  },
  weights: { light: 300, normal: 400, medium: 500, semibold: 600, bold: 700 },
  tracking: {
    tighter: "-0.05em",
    tight: "-0.025em",
    normal: "0em",
    wide: "0.025em",
    wider: "0.05em",
    widest: "0.1em",
  },
  leading: { tight: "1.25", snug: "1.375", normal: "1.5", relaxed: "1.625", loose: "2" },
  numeric: "tabular-nums",
  // No utility adjustment: Stackra's Arabic sizing lives in the `-ar` text styles; a brand may scale the utilities.
  arabic: { scale: 1, leading: 0 },
};
