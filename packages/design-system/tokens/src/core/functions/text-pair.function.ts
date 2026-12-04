/**
 * Stackra file contract:
 * Purpose: `textPair(fg, bg)`, a contrast pair for text: the foreground must reach 4.5:1 on the background in both
 *          schemes (WCAG 1.4.3). The default, stackra and Strata pair lists are written with it.
 * Boundary: pure; it names painted colours and measures nothing (`checkTheme` does).
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4); WCAG 2.2 (1.4.3 text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";

/** The minimum ratio of normal text against its ground (WCAG 1.4.3). */
const TEXT_MINIMUM = 4.5;

/**
 * The pair of `fg` on `bg`, held to the text minimum.
 *
 * @param fg - the painted name of the text colour.
 * @param bg - the painted name of the ground under it.
 * @example
 * textPair("foreground", "background"); // { fg: "foreground", bg: "background", min: 4.5 }
 */
export function textPair(fg: string, bg: string): ContrastPair {
  return { fg, bg, min: TEXT_MINIMUM };
}
