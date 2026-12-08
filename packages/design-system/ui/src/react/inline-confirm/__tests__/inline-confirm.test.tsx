/**
 * Stackra file contract:
 * Purpose: proves the web InlineConfirm: nothing while closed; an `alertdialog` named by its question and described by
 *          its line, modal to assistive technology, with focus on cancel; confirm and cancel call their handlers;
 *          Escape cancels and never reaches the overlay under it; Tab stays on its two buttons; focus goes back to what
 *          had it; a confirm's promise keeps it busy and refuses cancel until it settles; the default cancel word.
 * Boundary: jsdom with real HeroUI and React Aria.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (a confirm inside the drawer).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import { InlineConfirm } from "#react/inline-confirm/inline-confirm";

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

const button = (name: string) => screen.getByRole("button", { name });

/** An overlay's close control that asks the question, as a drawer with unsaved work would. */
function Host() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Close the drawer
      </button>
      <InlineConfirm
        isOpen={isOpen}
        title="Discard your changes?"
        confirmLabel="Discard"
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

describe("InlineConfirm (web)", () => {
  it("draws nothing while closed", () => {
    render(<InlineConfirm isOpen={false} title="Discard your changes?" confirmLabel="Discard" />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("is a modal alertdialog named by its question and described by its line, focus on cancel", async () => {
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        description="Your edits to this order are lost."
        confirmLabel="Discard"
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "Discard your changes?" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const described = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
    expect(described?.textContent).toBe("Your edits to this order are lost.");
    await vi.waitFor(() => expect(document.activeElement).toBe(button("Cancel")));
    expect(button("Discard").className).toContain("button--danger");
  });

  it("confirms and cancels through its buttons", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="default"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(button("Discard").className).toContain("button--primary");
    act(() => button("Keep editing").click());
    expect(onCancel).toHaveBeenCalledOnce();
    act(() => button("Discard").click());
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("cancels on Escape, which never reaches the overlay under it", () => {
    const onCancel = vi.fn();
    const underneath = vi.fn();
    document.body.addEventListener("keydown", underneath);
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        onCancel={onCancel}
      />,
    );
    fireEvent.keyDown(button("Cancel"), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
    expect(underneath).not.toHaveBeenCalled();
    document.body.removeEventListener("keydown", underneath);
  });

  it("keeps Tab on its two buttons", () => {
    render(<InlineConfirm isOpen title="Discard your changes?" confirmLabel="Discard" />);
    act(() => button("Discard").focus());
    fireEvent.keyDown(button("Discard"), { key: "Tab" });
    expect(document.activeElement).toBe(button("Cancel"));
    fireEvent.keyDown(button("Cancel"), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(button("Discard"));
  });

  it("gives focus back to what had it when the person cancels", async () => {
    render(<Host />);
    const opener = button("Close the drawer");
    act(() => opener.focus());
    act(() => opener.click());
    await vi.waitFor(() => expect(document.activeElement).toBe(button("Cancel")));
    act(() => button("Cancel").click());
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("stays busy while a confirm's promise runs and refuses to cancel", async () => {
    const work = deferred();
    const onConfirm = () => work.promise;
    const onCancel = vi.fn();
    render(
      <InlineConfirm
        isOpen
        title="Discard your changes?"
        confirmLabel="Discard"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    act(() => button("Discard").click());
    expect(button("Discard").hasAttribute("data-pending")).toBe(true);
    expect((button("Cancel") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(button("Discard"), { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => work.resolve());
    expect(button("Discard").hasAttribute("data-pending")).toBe(false);
  });

  it("shows the busy state the caller sets", () => {
    render(<InlineConfirm isOpen isLoading title="Discard your changes?" confirmLabel="Discard" />);
    expect(button("Discard").hasAttribute("data-pending")).toBe(true);
  });
});
