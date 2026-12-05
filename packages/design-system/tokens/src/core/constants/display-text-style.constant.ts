/**
 * Stackra file contract:
 * Purpose: `DISPLAY_TEXT_STYLE`, the `display` text style: the marketing size, 56px at weight 600 in the display stack,
 *          set tight. ADR 0537 keeps it at the stackra theme's value, so both themes start `typography` with it.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 4: `display` stays).
 */
import type { TypographyToken } from "#contracts/types/typography-token.type";

/** The display style. */
export const DISPLAY_TEXT_STYLE: TypographyToken = {
  weight: 600,
  size: "56px",
  lineHeight: "1.05",
  family: "display",
  letterSpacing: "-0.035em",
};
