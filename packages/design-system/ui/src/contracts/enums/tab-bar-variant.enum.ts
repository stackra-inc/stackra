/**
 * Stackra file contract:
 * Purpose: the looks of the web TabBar: `floating` is a pill clear of the screen edges, the current tab on a
 *          lozenge; `docked` is the full-width bar with a top rule.
 * Boundary: the values only. Web only: the native TabBar takes no variant.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (as amended on 2026-12-03); STA-3125.
 */

/** The looks of the web TabBar. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the looks carry no labels.
export const TabBarVariant = Object.freeze(["floating", "docked"] as const);

/** One TabBar look. */
export type TabBarVariant = (typeof TabBarVariant)[number];
