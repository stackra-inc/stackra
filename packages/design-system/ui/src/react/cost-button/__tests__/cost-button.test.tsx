/**
 * Stackra file contract:
 * Purpose: proves the web CostButton runs the confirmation its cost picks: `free` runs at once; `reversible` runs,
 *          then offers Undo in a toast, and Undo puts the record back; `unsaved` asks to be pressed again; `people` and
 *          `money` ask in an AlertDialog with the caller's words and stay busy while the work runs; `irreversible`
 *          asks for the name, then the hold; `reason` asks why first and the reason reaches `onAction`; a step-up runs
 *          after the confirmation and nothing runs when it is refused; a step-up with no provider throws.
 * Boundary: jsdom with real HeroUI and React Aria, and a mounted ToastProvider (stand-ins for `matchMedia` and
 *           `ResizeObserver`, which jsdom lacks).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (confirm by cost).
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CircleAlert, Info } from "lucide-react";
import { useState, type ReactNode } from "react";

import { CostButton } from "#react/cost-button/cost-button";
import type { CostButtonProps } from "#react/cost-button/cost-button.props";
import { StepUpProvider } from "#react/hooks/step-up-provider";
import { toast } from "#react/toast/toast";
import { ToastProvider } from "#react/toast/toast-provider";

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

/** Watches nothing: jsdom has no layout. */
class ResizeObserverStandIn {
  observe() {}

  unobserve() {}

  disconnect() {}
}

/** The app around the button: its icons and the one toast region. */
const wrap = (children: ReactNode) =>
  render(
    <IconRegistryProvider registry={registry}>
      {children}
      <ToastProvider dismissLabel="Dismiss" />
    </IconRegistryProvider>,
  );

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => act(() => button(name).click());

/** A record that is archived and put back, as an app's own would be. */
function Project() {
  const [isArchived, setArchived] = useState(false);
  return (
    <>
      <p>{isArchived ? "Archived" : "Active"}</p>
      <CostButton
        cost="reversible"
        onAction={() => setArchived(true)}
        undo={{ message: "Project archived", onUndo: () => setArchived(false) }}
      >
        Archive
      </CostButton>
    </>
  );
}

/** A handler that does nothing. */
const nothing = (): undefined => undefined;

/**
 * A button the page under an open dialog holds: React Aria hides that page from assistive technology, so it is found
 * among the hidden ones.
 */
const hiddenButton = (name: string) => screen.getByRole("button", { name, hidden: true });

/** The last button of a name: the dialog's confirm, when the page's own button has the same words. */
const lastButton = (name: string) =>
  screen.getAllByRole("button", { name }).at(-1) as HTMLButtonElement;

describe("CostButton (web)", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverStandIn);
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => {
    act(() => toast.clear());
    vi.unstubAllGlobals();
  });

  it("runs a free action at once", () => {
    const onAction = vi.fn();
    wrap(
      <CostButton cost="free" onAction={onAction}>
        Copy link
      </CostButton>,
    );
    press("Copy link");
    expect(onAction).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("runs a reversible action, then offers Undo, which puts the record back", async () => {
    wrap(<Project />);
    press("Archive");
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(await screen.findByText("Project archived")).toBeTruthy();
    press("Undo");
    expect(screen.getByText("Active")).toBeTruthy();
  });

  it("asks an unsaved action to be pressed again", () => {
    const onAction = vi.fn();
    wrap(
      <CostButton cost="unsaved" armedLabel="Press again to discard" onAction={onAction}>
        Discard
      </CostButton>,
    );
    press("Discard");
    expect(onAction).not.toHaveBeenCalled();
    press("Press again to discard");
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("asks an action that reaches people in a dialog with its words, and runs it on confirm", () => {
    const onAction = vi.fn();
    wrap(
      <CostButton
        cost="people"
        confirm={{
          title: "Send the invoice to 12 people?",
          description: "Each of them gets an email.",
        }}
        onAction={onAction}
      >
        Send invoice
      </CostButton>,
    );
    press("Send invoice");
    expect(onAction).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", { name: "Send the invoice to 12 people?" });
    expect(dialog.textContent).toContain("Each of them gets an email.");
    expect(button("Cancel")).toBeTruthy();
    act(() => screen.getAllByRole("button", { name: "Send invoice" }).at(-1)?.click());
    expect(onAction).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("keeps a money dialog open and busy while the work runs", async () => {
    const work = deferred();
    const onAction = vi.fn(() => work.promise);
    wrap(
      <CostButton
        cost="money"
        confirm={{
          title: "Refund SAR 420?",
          description: "The money goes back to the customer's card.",
          confirmLabel: "Refund SAR 420",
        }}
        onAction={onAction}
      >
        Refund
      </CostButton>,
    );
    press("Refund");
    press("Refund SAR 420");
    expect(button("Refund SAR 420").hasAttribute("data-pending")).toBe(true);
    expect(hiddenButton("Refund").hasAttribute("data-pending")).toBe(true);
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    work.resolve();
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(hiddenButton("Refund").hasAttribute("data-pending")).toBe(false);
  });

  it("asks for the name, then the hold, before an irreversible action", async () => {
    const onAction = vi.fn();
    wrap(
      <CostButton
        cost="irreversible"
        confirm={{
          title: "Delete the project Acme?",
          description: "Its orders are deleted for good.",
          name: "Acme",
        }}
        onAction={onAction}
      >
        Delete project
      </CostButton>,
    );
    expect(button("Delete project").className).toContain("button--danger");
    press("Delete project");
    expect(screen.getByRole("alertdialog", { name: "Delete the project Acme?" })).toBeTruthy();
    expect(lastButton("Delete project").disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Type “Acme” to confirm" }), {
      target: { value: "acme" },
    });
    fireEvent.keyDown(lastButton("Delete project"), { key: " " });
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledOnce(), { timeout: 3000 });
    fireEvent.keyUp(lastButton("Delete project"), { key: " " });
  });

  it("asks why first, refuses an empty reason, and hands the reason to the action", () => {
    const onAction = vi.fn();
    wrap(
      <CostButton
        cost="reversible"
        reason={{}}
        undo={{ message: "Suspended", onUndo: () => undefined }}
        onAction={onAction}
      >
        Suspend member
      </CostButton>,
    );
    press("Suspend member");
    expect(screen.getByRole("alertdialog", { name: "Suspend member?" })).toBeTruthy();
    act(() => lastButton("Suspend member").click());
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Give a reason.");
    fireEvent.change(screen.getByRole("textbox", { name: /Reason/ }), {
      target: { value: " Late payments " },
    });
    act(() => lastButton("Suspend member").click());
    expect(onAction).toHaveBeenCalledExactlyOnceWith("Late payments");
  });

  it("asks for a step-up after the confirmation, and runs nothing when it is refused", async () => {
    const onAction = vi.fn();
    let isProven = false;
    const onStepUp = vi.fn(() => Promise.resolve(isProven));
    wrap(
      <StepUpProvider onStepUp={onStepUp}>
        <CostButton
          cost="money"
          isStepUpRequired
          confirm={{
            title: "Pay out SAR 900?",
            description: "To the account ending 4410.",
            confirmLabel: "Pay out",
          }}
          onAction={onAction}
        >
          Pay out now
        </CostButton>
      </StepUpProvider>,
    );
    press("Pay out now");
    expect(onStepUp).not.toHaveBeenCalled();
    press("Pay out");
    await vi.waitFor(() => expect(onStepUp).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(button("Pay out").hasAttribute("data-pending")).toBe(false));
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    isProven = true;
    press("Pay out");
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("throws when a step-up is required and no provider is above it", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() =>
      render(
        <CostButton cost="free" isStepUpRequired onAction={() => undefined}>
          Export
        </CostButton>,
      ),
    ).toThrow("CostButton: isStepUpRequired needs a StepUpProvider above it");
    quiet.mockRestore();
  });

  it("requires the words a cost needs and refuses the ones it would ignore", () => {
    const undo = { message: "m", onUndo: nothing };
    const onAction = nothing;
    const confirm = { title: "t", description: "d" };
    // @ts-expect-error a reversible action must say how to undo it
    const a: CostButtonProps = { cost: "reversible", children: "Archive", onAction };
    // @ts-expect-error an action that reaches people must say who, in its dialog
    const b: CostButtonProps = { cost: "people", children: "Send", onAction };
    // @ts-expect-error an irreversible action must name what is typed
    const c: CostButtonProps = { cost: "irreversible", children: "Delete", confirm, onAction };
    // @ts-expect-error a free action offers no Undo
    const d: CostButtonProps = { cost: "free", children: "Copy", undo, onAction };
    expect([a, b, c, d]).toHaveLength(4);
  });
});
