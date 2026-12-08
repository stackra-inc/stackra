/**
 * Stackra file contract:
 * Purpose: `confirmationOf`, the one rule that picks how a person confirms an action from what a mistake would cost:
 *          `free` runs at once, `reversible` runs and offers Undo, `unsaved` asks to be pressed again, `people` and
 *          `money` ask in a dialog and `irreversible` asks for the name to be typed, then held. Where the action runs
 *          from only matters for `unsaved`: a menu item or a command has no control left to press again, so it asks in
 *          a dialog, and an overlay's own dismissal asks inside the overlay. Asking for a reason needs a dialog, so it
 *          lifts any lighter confirmation to `dialog`; the hold already asks in one.
 * Boundary: pure. The components that host an action call it with their own place, so no screen picks a confirmation
 *           by hand; a confirmation is never weaker than its cost's.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same rule on web and native); STA-3049 (confirm by cost, owner
 *          approval 2026-12-08); WCAG 2.2 SC 3.3.4.
 */
import type { ActionConfirmation } from "#contracts/enums/action-confirmation.enum";
import type { ActionCost } from "#contracts/enums/action-cost.enum";
import type { ConfirmationPlace } from "#contracts/enums/confirmation-place.enum";

/** The confirmation each cost asks for on a button, the place with the most room. */
const ON_A_BUTTON: Readonly<Record<ActionCost, ActionConfirmation>> = Object.freeze({
  free: "none",
  reversible: "undo",
  unsaved: "press-again",
  people: "dialog",
  money: "dialog",
  irreversible: "hold",
});

/** The confirmations lighter than a dialog, which asking for a reason lifts to one. */
const LIGHTER_THAN_A_DIALOG: ReadonlySet<ActionConfirmation> = new Set([
  "none",
  "undo",
  "press-again",
  "inline",
]);

/**
 * How a person confirms an action of `cost`.
 *
 * @param cost - what a mistake with the action would cost
 * @param options - where the action runs from (`button` by default) and whether it asks for a reason
 * @returns the confirmation, never weaker than the cost's own
 * @example
 * confirmationOf("unsaved"); // "press-again"
 * confirmationOf("unsaved", { place: "overlay" }); // "inline"
 * confirmationOf("reversible", { asksReason: true }); // "dialog"
 */
export function confirmationOf(
  cost: ActionCost,
  {
    place = "button",
    asksReason = false,
  }: {
    readonly place?: ConfirmationPlace | undefined;
    readonly asksReason?: boolean | undefined;
  } = {},
): ActionConfirmation {
  const own = ON_A_BUTTON[cost];
  // Pressing again needs a control to turn into: a menu item or a command has closed, so it asks in a dialog; an
  // overlay's own dismissal (Escape, the backdrop, back) asks inside that overlay.
  const placed =
    own !== "press-again" || place === "button" ? own : place === "overlay" ? "inline" : "dialog";
  return asksReason && LIGHTER_THAN_A_DIALOG.has(placed) ? "dialog" : placed;
}
