/**
 * Stackra file contract:
 * Purpose: proves the native CostButton wires each cost to its confirmation: `free` runs at once; `reversible` runs,
 *          then offers Undo through `toast.undo`, and Undo puts the record back; `unsaved` is a PressAgainButton; a cost
 *          that reaches people opens an AlertDialog with the caller's words; `irreversible` opens a HoldConfirmDialog
 *          with the name; `reason` opens a ReasonDialog whose reason reaches `onAction`; a refused step-up keeps the
 *          dialog open and runs nothing; a step-up with no provider throws.
 * Boundary: React Native does not render in vitest, so the Button, the PressAgainButton, the three dialogs and the
 *           toast are recording stand-ins; what reaches them is checked and their callbacks are called by hand.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049 (confirm by cost).
 */
// @vitest-environment jsdom
import { act, render } from "@testing-library/react";

import { CostButton } from "#native/cost-button/cost-button";
import { StepUpProvider } from "#react/hooks/step-up-provider";

const { state, recorder } = vi.hoisted(() => {
  const recorded = {
    button: undefined as Record<string, unknown> | undefined,
    pressAgain: undefined as Record<string, unknown> | undefined,
    alert: undefined as Record<string, unknown> | undefined,
    reason: undefined as Record<string, unknown> | undefined,
    hold: undefined as Record<string, unknown> | undefined,
    undos: [] as { message: string; options: Record<string, unknown> }[],
  };
  /** A stand-in component that records the props it was last given and draws nothing. */
  const record = (key: "button" | "pressAgain" | "alert" | "reason" | "hold") =>
    function Recorder(props: Record<string, unknown>) {
      recorded[key] = props;
      return null;
    };
  return { state: recorded, recorder: record };
});

vi.mock("#native/button/button", () => ({ Button: recorder("button") }));
vi.mock("#native/press-again-button/press-again-button", () => ({
  PressAgainButton: recorder("pressAgain"),
}));
vi.mock("#native/alert-dialog/alert-dialog", () => ({ AlertDialog: recorder("alert") }));
vi.mock("#native/reason-dialog/reason-dialog", () => ({ ReasonDialog: recorder("reason") }));
vi.mock("#native/hold-confirm-dialog/hold-confirm-dialog", () => ({
  HoldConfirmDialog: recorder("hold"),
}));
vi.mock("#native/toast/toast", () => ({
  toast: {
    undo: (message: string, options: Record<string, unknown>) =>
      state.undos.push({ message, options }),
  },
}));

/** Calls the handler a stand-in was given under `name`, failing the test when there is none. */
function call(
  props: Record<string, unknown> | undefined,
  name: string,
  ...args: unknown[]
): unknown {
  const handler = props?.[name];
  if (typeof handler !== "function") throw new Error(`no ${name} handler`);
  return (handler as (...given: unknown[]) => unknown)(...args);
}

const press = () => act(() => void call(state.button, "onPress"));

describe("CostButton (native)", () => {
  beforeEach(() => {
    state.button = undefined;
    state.pressAgain = undefined;
    state.alert = undefined;
    state.reason = undefined;
    state.hold = undefined;
    state.undos = [];
  });

  it("runs a free action at once", () => {
    const onAction = vi.fn();
    render(
      <CostButton cost="free" onAction={onAction}>
        Copy link
      </CostButton>,
    );
    expect(state.button).toMatchObject({ children: "Copy link", isLoading: false });
    press();
    expect(onAction).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(state.alert).toBeUndefined();
  });

  it("runs a reversible action, then offers Undo, which puts the record back", () => {
    const record = { isArchived: false };
    render(
      <CostButton
        cost="reversible"
        onAction={() => {
          record.isArchived = true;
        }}
        undo={{
          message: "Project archived",
          onUndo: () => {
            record.isArchived = false;
          },
        }}
      >
        Archive
      </CostButton>,
    );
    press();
    expect(record.isArchived).toBe(true);
    expect(state.undos).toHaveLength(1);
    expect(state.undos[0]?.message).toBe("Project archived");
    act(() => void call(state.undos[0]?.options, "onUndo"));
    expect(record.isArchived).toBe(false);
  });

  it("asks an unsaved action to be pressed again", () => {
    const onAction = vi.fn();
    render(
      <CostButton cost="unsaved" armedLabel="Press again to discard" onAction={onAction}>
        Discard
      </CostButton>,
    );
    expect(state.button).toBeUndefined();
    expect(state.pressAgain).toMatchObject({
      children: "Discard",
      armedLabel: "Press again to discard",
    });
    act(() => {
      call(state.pressAgain, "onConfirm");
    });
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("asks an action that reaches people in an AlertDialog with its words", () => {
    const onAction = vi.fn();
    render(
      <CostButton
        cost="people"
        confirm={{ title: "Send to 12 people?", description: "Each gets an email." }}
        onAction={onAction}
      >
        Send invoice
      </CostButton>,
    );
    expect(state.alert).toMatchObject({ isOpen: false });
    press();
    expect(onAction).not.toHaveBeenCalled();
    expect(state.alert).toMatchObject({
      isOpen: true,
      title: "Send to 12 people?",
      description: "Each gets an email.",
      confirmLabel: "Send invoice",
      cancelLabel: "Cancel",
      tone: "default",
    });
    act(() => {
      call(state.alert, "onConfirm");
    });
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("asks an irreversible action in the hold dialog, with the name, in the danger variant", () => {
    const onAction = vi.fn();
    render(
      <CostButton
        cost="irreversible"
        confirm={{ title: "Delete Acme?", description: "Gone for good.", name: "Acme" }}
        onAction={onAction}
      >
        Delete project
      </CostButton>,
    );
    expect(state.button).toMatchObject({ variant: "danger" });
    press();
    expect(state.hold).toMatchObject({
      isOpen: true,
      name: "Acme",
      confirmLabel: "Delete project",
    });
    act(() => {
      call(state.hold, "onConfirm", undefined);
    });
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("asks why first and hands the reason to the action", () => {
    const onAction = vi.fn();
    render(
      <CostButton cost="free" reason={{ minLength: 3 }} onAction={onAction}>
        Suspend member
      </CostButton>,
    );
    press();
    expect(state.reason).toMatchObject({
      isOpen: true,
      title: "Suspend member?",
      confirmLabel: "Suspend member",
      reason: { minLength: 3 },
    });
    act(() => {
      call(state.reason, "onConfirm", "Late payments");
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith("Late payments");
  });

  it("runs nothing when the step-up is refused, and keeps the dialog waiting on it", async () => {
    const onAction = vi.fn();
    const onStepUp = vi.fn(() => false);
    render(
      <StepUpProvider onStepUp={onStepUp}>
        <CostButton
          cost="money"
          isStepUpRequired
          confirm={{ title: "Pay out SAR 900?", description: "To the account ending 4410." }}
          onAction={onAction}
        >
          Pay out
        </CostButton>
      </StepUpProvider>,
    );
    press();
    let answer: unknown;
    act(() => {
      answer = call(state.alert, "onConfirm");
    });
    await expect(answer).rejects.toThrow("The person did not prove who they are");
    expect(onStepUp).toHaveBeenCalledOnce();
    expect(onAction).not.toHaveBeenCalled();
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
});
