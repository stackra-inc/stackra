/**
 * Stackra file contract:
 * Purpose: `ActionCost`, what a mistake with an action would cost, cheapest first: `free` (nothing is lost),
 *          `reversible` (it can be put back), `unsaved` (only the person's own unsaved work, quick to redo), `people`
 *          (it reaches other people: a message, an invite, a publish), `money` (it moves money) and `irreversible`
 *          (it cannot be undone). An action declares its cost once and the cost picks how the person confirms it.
 * Boundary: the values only; `confirmationOf` holds the rule and the components apply it, so no screen picks a
 *           confirmation by hand.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 3.3.4.
 */

/** The costs, cheapest first. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the costs carry no labels.
export const ActionCost = Object.freeze([
  "free",
  "reversible",
  "unsaved",
  "people",
  "money",
  "irreversible",
] as const);

/** What a mistake with one action would cost. */
export type ActionCost = (typeof ActionCost)[number];
