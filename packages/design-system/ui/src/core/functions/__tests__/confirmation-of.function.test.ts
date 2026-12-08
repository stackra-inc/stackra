/**
 * Stackra file contract:
 * Purpose: proves `confirmationOf`, the confirm-by-cost rule: every cost maps to its confirmation on a button; an
 *          `unsaved` cost asks in a dialog from a menu and inside the overlay at an overlay's own dismissal, while no
 *          other cost changes with the place; asking for a reason lifts anything lighter than a dialog to a dialog and
 *          leaves the dialog and the hold as they are; and no cost is ever confirmed more lightly than on a button.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3049 (confirm by cost, owner approval 2026-12-08).
 */
import { ActionConfirmation } from "#contracts/enums/action-confirmation.enum";
import { ActionCost } from "#contracts/enums/action-cost.enum";
import { ConfirmationPlace } from "#contracts/enums/confirmation-place.enum";
import { confirmationOf } from "#core/functions/confirmation-of.function";

/** How strong a confirmation is: its position in the enum, which lists them weakest first. */
const strength = (confirmation: ActionConfirmation): number =>
  ActionConfirmation.indexOf(confirmation);

describe("confirmationOf", () => {
  it("maps each cost to its confirmation on a button", () => {
    expect(confirmationOf("free")).toBe("none");
    expect(confirmationOf("reversible")).toBe("undo");
    expect(confirmationOf("unsaved")).toBe("press-again");
    expect(confirmationOf("people")).toBe("dialog");
    expect(confirmationOf("money")).toBe("dialog");
    expect(confirmationOf("irreversible")).toBe("hold");
    expect(confirmationOf("unsaved", { place: "button" })).toBe("press-again");
  });

  it("asks an unsaved cost in a dialog from a menu, and inside the overlay at its dismissal", () => {
    expect(confirmationOf("unsaved", { place: "menu" })).toBe("dialog");
    expect(confirmationOf("unsaved", { place: "overlay" })).toBe("inline");
  });

  it.each(ActionCost.filter((cost) => cost !== "unsaved"))(
    "keeps the confirmation of %s wherever it runs from",
    (cost) => {
      const onAButton = confirmationOf(cost);
      for (const place of ConfirmationPlace)
        expect(confirmationOf(cost, { place })).toBe(onAButton);
    },
  );

  it("lifts a confirmation lighter than a dialog to a dialog when a reason is asked", () => {
    expect(confirmationOf("free", { asksReason: true })).toBe("dialog");
    expect(confirmationOf("reversible", { asksReason: true })).toBe("dialog");
    expect(confirmationOf("unsaved", { asksReason: true })).toBe("dialog");
    expect(confirmationOf("unsaved", { place: "overlay", asksReason: true })).toBe("dialog");
  });

  it("keeps the dialog and the hold when a reason is asked", () => {
    expect(confirmationOf("people", { asksReason: true })).toBe("dialog");
    expect(confirmationOf("money", { asksReason: true })).toBe("dialog");
    expect(confirmationOf("irreversible", { asksReason: true })).toBe("hold");
    expect(confirmationOf("irreversible", { place: "menu", asksReason: true })).toBe("hold");
  });

  it("never confirms a cost more lightly than on a button, and grows with the cost", () => {
    for (const cost of ActionCost)
      for (const place of ConfirmationPlace)
        for (const asksReason of [false, true])
          expect(strength(confirmationOf(cost, { place, asksReason }))).toBeGreaterThanOrEqual(
            strength(confirmationOf(cost)),
          );
    const onAButton = ActionCost.map((cost) => strength(confirmationOf(cost)));
    expect(onAButton).toEqual([...onAButton].toSorted((a, b) => a - b));
  });

  it("reads an explicit undefined as the defaults", () => {
    expect(confirmationOf("unsaved", { place: undefined, asksReason: undefined })).toBe(
      "press-again",
    );
  });
});
