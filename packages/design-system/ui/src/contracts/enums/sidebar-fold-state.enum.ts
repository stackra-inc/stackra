/**
 * Stackra file contract:
 * Purpose: the fold states of a Sidebar, which a person may keep as a preference: `open`, `folded` (to the 52 px strip
 *          of the places) and `hidden` (out of the page; it peeks over the page while the pointer rests on its edge).
 * Boundary: the values only. Below the mobile breakpoint the sidebar is a drawer whatever the state.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0312 (controlled and uncontrolled state); ADR 0317; STA-3811 (the
 *          owner's rail decision, 2026-12-09).
 */

/** The fold states of a sidebar. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels.
export const SidebarFoldState = Object.freeze(["open", "folded", "hidden"] as const);

/** One sidebar fold state. */
export type SidebarFoldState = (typeof SidebarFoldState)[number];
