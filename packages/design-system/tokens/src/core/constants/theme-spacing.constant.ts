/**
 * Stackra file contract:
 * Purpose: `THEME_SPACING`, the named spacing steps of the stackra and Strata themes on the 4px unit. ADR 0537 keeps the
 *          spacing, so both themes use this one value.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 4: the spacing stays).
 */
import type { Theme } from "#contracts/types/theme.type";

/** Step name to its length in pixels. */
export const THEME_SPACING: Theme["spacing"] = {
  "1": "4px",
  "2": "8px",
  "3": "12px",
  "4": "16px",
  "5": "20px",
  "6": "24px",
  "8": "32px",
  "10": "40px",
  "12": "48px",
  "16": "64px",
  "18": "72px",
  "20": "80px",
};
