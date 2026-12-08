/**
 * Stackra file contract:
 * Purpose: `ConfirmationPlace`, where an action is run from, which decides how an `unsaved` cost is confirmed: a `button`
 *          can turn into its own confirmation (press again); a `menu` item, a command or a key has nothing to turn
 *          into once it closes (a dialog); an `overlay`'s own dismissal (Escape, the backdrop, its close button, back)
 *          asks inside that overlay (an inline confirm).
 * Boundary: the values only; the component that hosts the action supplies its place, never the screen.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08).
 */

/** The places an action runs from. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the places carry no labels.
export const ConfirmationPlace = Object.freeze(["button", "menu", "overlay"] as const);

/** Where one action is run from. */
export type ConfirmationPlace = (typeof ConfirmationPlace)[number];
