/**
 * Stackra file contract:
 * Purpose: `edgePair(fg, bg)`, a contrast pair for a non-text mark (a focus ring, a field edge, a chart colour, large
 *          display text): it must reach 3:1 on the background in both schemes (WCAG 1.4.11). The default, stackra
 *          and Strata pair lists are written with it.
 * Boundary: pure; it names painted colours and measures nothing (`checkTheme` does).
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4); WCAG 2.2 (1.4.11 non-text).
 */
import type { ContrastPair } from "#contracts/types/contrast-pair.type";

/** The minimum ratio of a mark or an edge against its ground (WCAG 1.4.11). */
const EDGE_MINIMUM = 3;

/**
 * The pair of `fg` on `bg`, held to the non-text minimum.
 *
 * @param fg - the painted name of the mark or edge.
 * @param bg - the painted name of the ground under it.
 * @example
 * edgePair("focus", "background"); // { fg: "focus", bg: "background", min: 3 }
 */
export function edgePair(fg: string, bg: string): ContrastPair {
  return { fg, bg, min: EDGE_MINIMUM };
}
