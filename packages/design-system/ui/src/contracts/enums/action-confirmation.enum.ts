/**
 * Stackra file contract:
 * Purpose: `ActionConfirmation`, how a person confirms an action, weakest first: `none` (it runs at once), `undo` (it
 *          runs at once and a toast offers Undo), `press-again` (the button asks to be pressed a second time within
 *          four seconds), `inline` (a question inside the overlay that owns the work, a drawer or a sheet), `dialog`
 *          (an AlertDialog that names who is reached or the amount) and `hold` (type the name, then press and hold).
 * Boundary: the values only; `confirmationOf` maps an `ActionCost` and the place it runs from to one of them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 3.3.4.
 */

/** The confirmations, weakest first. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the confirmations carry no labels.
export const ActionConfirmation = Object.freeze([
  "none",
  "undo",
  "press-again",
  "inline",
  "dialog",
  "hold",
] as const);

/** One way to confirm an action. */
export type ActionConfirmation = (typeof ActionConfirmation)[number];
