/**
 * Stackra file contract:
 * Purpose: `THEME_FONT_FAMILY`, the font stacks of the stackra and Strata themes: Geist, Geist Mono and IBM Plex Sans
 *          Arabic. ADR 0537 keeps the stackra theme's fonts, so both themes use this one value.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract). No display stacks: they default to sans and arabic, and a brand's
 *           theme.json sets its own (brand rules §33).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 4: the fonts stay).
 */
import type { FontFamilies } from "#contracts/types/font-families.type";

/** The sans, mono and Arabic stacks, each ending in the system fallbacks. */
export const THEME_FONT_FAMILY: FontFamilies = {
  sans: '"Geist", ui-sans-serif, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, "SFMono-Regular", "Menlo", monospace',
  arabic: '"IBM Plex Sans Arabic", "Geist", system-ui, "Segoe UI", "Tahoma", sans-serif',
};
