/**
 * Stackra file contract:
 * Purpose: the states of a SidePanel: `closed` (out of the page, its launcher shown), `open` (a column at the end edge
 *          that pushes the page), `expanded` (it takes the whole content area) and `strip` (folded to a narrow strip of
 *          its tabs at the end edge, one press from open).
 * Boundary: the values only. On a small screen `open` and `expanded` are both a drawer over the page, and `strip` is
 *           closed: a phone has no room for a strip.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317; owner request 2026-10-29 (STA-1371, side panel); STA-3811 (the
 *          folded strip).
 */

/** The states of a side panel. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels.
export const SidePanelState = Object.freeze(["closed", "open", "expanded", "strip"] as const);

/** One side panel state. */
export type SidePanelState = (typeof SidePanelState)[number];
