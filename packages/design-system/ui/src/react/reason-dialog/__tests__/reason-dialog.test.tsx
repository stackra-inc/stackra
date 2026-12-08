/**
 * Stackra file contract:
 * Purpose: proves the web ReasonDialog: a required reason cannot be empty (the refusal shows on the field, announced,
 *          and the dialog stays open), and the reason reaches the audit callback trimmed once it passes; an optional
 *          reason may be left out; a reason shorter than its minimum is refused; with `name` the confirm button stays
 *          off until the typed name matches; the dialog stays open and busy while the callback's promise runs; the
 *          rule's own words win over the catalogue's; it is an alertdialog in the danger tone by default.
 * Boundary: jsdom with real HeroUI and React Aria.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049, STA-3033 and STA-3360.
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CircleAlert, Info } from "lucide-react";
import type { ReactElement } from "react";

import { ReasonDialog } from "#react/reason-dialog/reason-dialog";
import type { ReasonDialogProps } from "#react/reason-dialog/reason-dialog.props";

/** A promise the test settles by hand. */
function deferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: () => void;
} {
  const handles: { resolve?: () => void; reject?: () => void } = {};
  const promise = new Promise<void>((resolve, reject) => {
    handles.resolve = resolve;
    handles.reject = () => reject(new Error("refused"));
  });
  return { promise, resolve: () => handles.resolve?.(), reject: () => handles.reject?.() };
}

const registry = defineIconRegistry({ info: Info, "circle-alert": CircleAlert });

/** The dialog as an app draws it, open. */
const ui = (props: Partial<ReasonDialogProps> = {}): ReactElement => (
  <IconRegistryProvider registry={registry}>
    <ReasonDialog
      title="Suspend this member?"
      description="They cannot sign in until the suspension is lifted."
      confirmLabel="Suspend member"
      defaultOpen
      {...props}
    />
  </IconRegistryProvider>
);

const confirmButton = () =>
  screen.getByRole("button", { name: "Suspend member" }) as HTMLButtonElement;
const typeReason = (text: string) =>
  fireEvent.change(screen.getByRole("textbox", { name: /Reason/ }), { target: { value: text } });

describe("ReasonDialog (web)", () => {
  it("is an alertdialog in the danger tone, with the catalogue's words", () => {
    render(ui());
    expect(screen.getByRole("alertdialog", { name: "Suspend this member?" })).toBeTruthy();
    expect(confirmButton().className).toContain("button--danger");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.getByText("Your reason is saved with this change.")).toBeTruthy();
  });

  it("refuses an empty reason, says so on the field and stays open", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm }));
    typeReason("   ");
    act(() => confirmButton().click());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give a reason.");
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });

  it("hands the trimmed reason to the audit callback and closes", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm }));
    typeReason("  Repeated late payments \n");
    act(() => confirmButton().click());
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Repeated late payments");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("lets an optional reason be left out", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, reason: { isRequired: false } }));
    act(() => confirmButton().click());
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("");
  });

  it("refuses a reason shorter than its minimum", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, reason: { minLength: 10 } }));
    typeReason("late");
    act(() => confirmButton().click());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give a reason of at least 10 characters.");
  });

  it("keeps the confirm button off until the typed name matches", () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, name: "Ada Lovelace" }));
    typeReason("Asked to close the account");
    expect(confirmButton().disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Type “Ada Lovelace” to confirm" }), {
      target: { value: "ada  lovelace" },
    });
    expect(confirmButton().disabled).toBe(false);
    act(() => confirmButton().click());
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Asked to close the account");
  });

  it("stays open and busy while the audit callback's promise runs", async () => {
    const work = deferred();
    const onConfirm = vi.fn(() => work.promise);
    render(ui({ onConfirm }));
    typeReason("Fraud report");
    act(() => confirmButton().click());
    expect(confirmButton().hasAttribute("data-pending")).toBe(true);
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    await act(async () => work.resolve());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("uses the rule's own words", () => {
    render(
      ui({
        cancelLabel: "Keep member",
        reason: { label: "Why suspend them?", description: "Members see this." },
      }),
    );
    expect(screen.getByRole("textbox", { name: /Why suspend them\?/ })).toBeTruthy();
    expect(screen.getByText("Members see this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep member" })).toBeTruthy();
  });
});
