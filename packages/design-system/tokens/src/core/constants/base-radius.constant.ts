/**
 * Stackra file contract:
 * Purpose: `BASE_RADIUS`, the corners both themes share: a 0.25rem base, the field following it, and the 2px, 6px,
 *          pill and app-tile steps. The Strata theme adds its square chip and badge steps after them (ADR 0537
 *          decision 4).
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 4).
 */
import type { ThemeRadius } from "#contracts/types/theme-radius.type";

/** The base radius, the field's and the named steps. */
export const BASE_RADIUS: ThemeRadius = {
  base: "0.25rem",
  field: "var(--radius)",
  steps: { sm: "2px", lg: "6px", full: "9999px", "app-tile": "21.875%" },
};
