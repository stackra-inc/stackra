/**
 * Stackra file contract:
 * Purpose: proves the web HoldConfirmDialog: an `alertdialog` named by its question and described by what is lost,
 *          focus on cancel; the hold cannot start until the typed name matches (case and spaces forgiven), and the
 *          line under the field says so; holding Space until it fills confirms once and closes; letting go early runs
 *          nothing and empties the fill; with `reason` the hold refuses to start until the reason passes, and the
 *          trimmed reason reaches `onConfirm`; a confirm's promise keeps it open and busy; cancel and Escape refuse;
 *          a controlled dialog starts every opening empty.
 * Boundary: jsdom with real HeroUI and React Aria; the hold is React Aria's keyboard press (Space down, then up), and
 *           `holdDuration` is short so the real clock runs it.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (type the name and hold).
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CircleAlert } from "lucide-react";
import type { ReactElement } from "react";

import { HoldConfirmDialog } from "#react/hold-confirm-dialog/hold-confirm-dialog";
import type { HoldConfirmDialogProps } from "#react/hold-confirm-dialog/hold-confirm-dialog.props";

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

const registry = defineIconRegistry({ "circle-alert": CircleAlert });

/** The dialog as an app draws it, open, with a short hold. */
const ui = (props: Partial<HoldConfirmDialogProps> = {}): ReactElement => (
  <IconRegistryProvider registry={registry}>
    <HoldConfirmDialog
      title="Delete the project Acme?"
      description="Its orders and invoices are deleted for good."
      name="Acme"
      confirmLabel="Delete project"
      holdDuration={30}
      defaultOpen
      {...props}
    />
  </IconRegistryProvider>
);

const holdButton = () =>
  screen.getByRole("button", { name: "Delete project" }) as HTMLButtonElement;
const typeName = (text: string) =>
  fireEvent.change(screen.getByRole("textbox", { name: "Type “Acme” to confirm" }), {
    target: { value: text },
  });
/** Space pressed down on the hold button: React Aria's keyboard press starts. */
const holdDown = () => fireEvent.keyDown(holdButton(), { key: " " });
/** Space let go. */
const letGo = () => fireEvent.keyUp(holdButton(), { key: " " });
const fill = () => document.querySelector<HTMLElement>('[data-slot="hold-confirm-fill"]');
const wait = (ms: number) =>
  act(async () => {
    await new Promise((done) => {
      setTimeout(done, ms);
    });
  });

describe("HoldConfirmDialog (web)", () => {
  it("names the thing, says what is lost, and starts on cancel", async () => {
    render(ui());
    const dialog = screen.getByRole("alertdialog", { name: "Delete the project Acme?" });
    const described = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
    expect(described?.textContent).toBe("Its orders and invoices are deleted for good.");
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" })),
    );
    expect(holdButton().className).toContain("button--danger");
  });

  it("cannot start the hold until the typed name matches", async () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm }));
    expect(holdButton().disabled).toBe(true);
    expect(screen.getByText("Type the name to unlock the button.")).toBeTruthy();
    typeName("Acm");
    expect(holdButton().disabled).toBe(true);
    holdDown();
    await wait(80);
    expect(onConfirm).not.toHaveBeenCalled();
    typeName("  acme ");
    expect(holdButton().disabled).toBe(false);
    expect(screen.getByText("Now press and hold the button until it fills.")).toBeTruthy();
  });

  it("confirms once the hold fills, then closes", async () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm }));
    typeName("Acme");
    holdDown();
    expect(holdButton().getAttribute("data-holding")).toBe("true");
    expect(fill()?.style.width).toBe("100%");
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledExactlyOnceWith(undefined));
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    // Space comes up after the dialog has gone, wherever focus went back to: nothing runs a second time.
    fireEvent.keyUp(document.activeElement ?? document.body, { key: " " });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("runs nothing and empties the fill when let go early", async () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, holdDuration: 200 }));
    typeName("Acme");
    holdDown();
    letGo();
    expect(holdButton().getAttribute("data-holding")).toBeNull();
    expect(fill()?.style.width).toBe("0%");
    await wait(300);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });

  it("asks why as well, refusing to hold until the reason passes, and hands it on trimmed", async () => {
    const onConfirm = vi.fn();
    render(ui({ onConfirm, reason: {} }));
    typeName("Acme");
    holdDown();
    letGo();
    expect(holdButton().getAttribute("data-holding")).toBeNull();
    expect(screen.getByText("Give a reason.")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: /Reason/ }), {
      target: { value: "  Duplicate of another project " },
    });
    expect(screen.queryByText("Give a reason.")).toBeNull();
    holdDown();
    await vi.waitFor(() =>
      expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Duplicate of another project"),
    );
  });

  it("stays open and busy while the confirm's promise runs", async () => {
    const work = deferred();
    const onConfirm = vi.fn(() => work.promise);
    const onCancel = vi.fn();
    render(ui({ onConfirm, onCancel }));
    typeName("Acme");
    holdDown();
    await vi.waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
    letGo();
    expect(holdButton().hasAttribute("data-pending")).toBe(true);
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => work.resolve());
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("refuses through cancel and Escape", () => {
    const onCancel = vi.fn();
    const { unmount } = render(ui({ onCancel }));
    act(() => screen.getByRole("button", { name: "Cancel" }).click());
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    unmount();
    render(ui({ onCancel, cancelLabel: "Keep project" }));
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("starts every opening of a controlled dialog with an empty field", () => {
    const { rerender } = render(ui({ isOpen: true }));
    typeName("Acme");
    rerender(ui({ isOpen: false }));
    rerender(ui({ isOpen: true }));
    expect(
      (screen.getByRole("textbox", { name: "Type “Acme” to confirm" }) as HTMLInputElement).value,
    ).toBe("");
    expect(holdButton().disabled).toBe(true);
  });
});
