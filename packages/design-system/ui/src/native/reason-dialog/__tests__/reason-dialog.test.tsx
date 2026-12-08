/**
 * Stackra file contract:
 * Purpose: proves the native ReasonDialog: a required reason cannot be empty (the confirm is kept open with `false`,
 *          and the refusal shows on the field and is announced), the reason reaches the audit callback trimmed once
 *          it passes, an optional reason may be left out, a short one is refused, the name gate keeps the confirm off
 *          until the typed name matches, and the defaults are the catalogue's cancel word and the danger tone.
 * Boundary: React Native does not render in vitest, so react-native, the AlertDialog, the TextField and the TextArea
 *           are recording stand-ins; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3049, STA-3033 and STA-3360.
 */
// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";

import { ReasonDialog } from "#native/reason-dialog/reason-dialog";

const state = vi.hoisted(() => ({
  dialog: {} as Record<string, unknown>,
  field: undefined as Record<string, unknown> | undefined,
  area: {} as Record<string, unknown>,
  announced: [] as string[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
    AccessibilityInfo: { announceForAccessibility: (text: string) => state.announced.push(text) },
  };
});
vi.mock("#native/alert-dialog/alert-dialog", async () => {
  const { createElement } = await import("react");
  return {
    AlertDialog: (props: Record<string, unknown>) => {
      state.dialog = props;
      return createElement("div", null, props["children"] as ReactNode);
    },
  };
});
vi.mock("#native/text-field/text-field", () => ({
  TextField: (props: Record<string, unknown>) => {
    state.field = props;
    return null;
  },
}));
vi.mock("#native/text-area/text-area", () => ({
  TextArea: (props: Record<string, unknown>) => {
    state.area = props;
    return null;
  },
}));

/** Presses the dialog's confirm button, as the AlertDialog would call it. */
const confirm = (): unknown => {
  let result: unknown;
  act(() => {
    result = (state.dialog["onConfirm"] as () => unknown)();
  });
  return result;
};
const typeReason = (text: string) =>
  act(() => (state.area["onChange"] as (v: string) => void)(text));

describe("ReasonDialog (native)", () => {
  beforeEach(() => {
    state.field = undefined;
    state.announced = [];
  });

  it("is a danger AlertDialog with the catalogue's cancel word and reason field", () => {
    render(<ReasonDialog title="Suspend this member?" confirmLabel="Suspend member" defaultOpen />);
    expect(state.dialog).toMatchObject({
      title: "Suspend this member?",
      confirmLabel: "Suspend member",
      cancelLabel: "Cancel",
      tone: "danger",
      defaultOpen: true,
      isConfirmDisabled: false,
    });
    expect(state.area).toMatchObject({
      label: "Reason",
      description: "Your reason is saved with this change.",
      isRequired: true,
      isInvalid: false,
      maxLength: 500,
      ai: false,
    });
    expect(state.field).toBeUndefined();
  });

  it("refuses an empty reason, keeps the dialog open, and shows and announces why", () => {
    const onConfirm = vi.fn();
    render(
      <ReasonDialog title="Suspend?" confirmLabel="Suspend" defaultOpen onConfirm={onConfirm} />,
    );
    typeReason("   ");
    expect(confirm()).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(state.area).toMatchObject({ isInvalid: true, errorMessage: "Give a reason." });
    expect(state.announced).toEqual(["Give a reason."]);
    typeReason("L");
    expect(state.area).toMatchObject({ isInvalid: false });
  });

  it("hands the trimmed reason to the audit callback, and passes on what it returns", () => {
    const pending = Promise.resolve();
    const onConfirm = vi.fn(() => pending);
    render(
      <ReasonDialog title="Suspend?" confirmLabel="Suspend" defaultOpen onConfirm={onConfirm} />,
    );
    typeReason("  Repeated late payments \n");
    expect(confirm()).toBe(pending);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("Repeated late payments");
  });

  it("lets an optional reason be left out, and refuses one shorter than its minimum", () => {
    const onConfirm = vi.fn();
    const { unmount } = render(
      <ReasonDialog
        title="Note?"
        confirmLabel="Save"
        defaultOpen
        reason={{ isRequired: false }}
        onConfirm={onConfirm}
      />,
    );
    confirm();
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith("");
    unmount();
    render(
      <ReasonDialog
        title="Note?"
        confirmLabel="Save"
        defaultOpen
        reason={{ minLength: 10 }}
        onConfirm={onConfirm}
      />,
    );
    typeReason("late");
    expect(confirm()).toBe(false);
    expect(state.area).toMatchObject({ errorMessage: "Give a reason of at least 10 characters." });
  });

  it("keeps the confirm off until the typed name matches", () => {
    render(
      <ReasonDialog
        title="Close the account?"
        confirmLabel="Close"
        defaultOpen
        name="Ada Lovelace"
      />,
    );
    expect(state.field).toMatchObject({ label: "Type “Ada Lovelace” to confirm", ai: false });
    expect(state.dialog["isConfirmDisabled"]).toBe(true);
    act(() => {
      if (state.field === undefined) throw new Error("no name field");
      (state.field["onChange"] as (v: string) => void)("ada  LOVELACE ");
    });
    expect(state.dialog["isConfirmDisabled"]).toBe(false);
  });
});
