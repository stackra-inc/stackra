/**
 * Stackra file contract:
 * Purpose: the layouts of a Sidebar drawn from `items`, which a person may switch between in the app's settings:
 *          `grouped` (one column: the places under their headings, the open place's pages under it), `two-level` (a
 *          52 px strip of the places beside a column of the open place's pages) and `workspace` (grouped, with the
 *          Today card at the top). Every layout folds to the same 52 px strip of the places, in the same order.
 * Boundary: the values only. The layout is how the sidebar is arranged, not how it looks (`SidebarVariant`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317; STA-3811 (the owner's rail decision, 2026-12-09).
 */

/** The layouts of a sidebar. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the layouts carry no labels.
export const SidebarLayout = Object.freeze(["grouped", "two-level", "workspace"] as const);

/** One sidebar layout. */
export type SidebarLayout = (typeof SidebarLayout)[number];
