/**
 * Stackra file contract:
 * Purpose: proves the shared hooks the web and native confirm dialogs and CostButtons draw: `useConfirmDialog` closes
 *          on a plain answer, stays open on `false`, stays busy while a promise runs and open when it rejects, and
 *          refuses to cancel while busy; `useConfirmAnswer` unlocks on the typed name, shows a reason's problem until
 *          it changes, trims the reason and starts empty at each opening; `useReasonField` words the field and its
 *          problems; `useCostButton` picks the dialog by the cost, runs at once or asks, offers Undo once a reversible
 *          action has run, and refuses a step-up with no provider.
 * Boundary: the hooks through `renderHook` in jsdom, with the catalogue's English words.
 * Runtime: browser
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0022 (test placement); STA-3049 (confirm by cost).
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";

import { useConfirmAnswer } from "#react/hooks/use-confirm-answer";
import { useConfirmDialog } from "#react/hooks/use-confirm-dialog";
import { useCostButton } from "#react/hooks/use-cost-button";
import { useReasonField } from "#react/hooks/use-reason-field";

/** A promise and the means to settle it from the test. */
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

describe("useConfirmDialog", () => {
  it("closes on a plain answer and stays open on false", () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useConfirmDialog({ defaultOpen: true, onOpenChange }));
    expect(result.current.isShown).toBe(true);
    act(() => result.current.settle(false));
    expect(result.current.isShown).toBe(true);
    act(() => result.current.settle(undefined));
    expect(result.current.isShown).toBe(false);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("stays busy while a promise runs, closes when it resolves and stays open when it rejects", async () => {
    const { result } = renderHook(() => useConfirmDialog({ defaultOpen: true }));
    const refused = deferred();
    act(() => result.current.settle(refused.promise));
    expect(result.current.isBusy).toBe(true);
    await act(async () => {
      refused.reject();
      await refused.promise.catch(() => undefined);
    });
    expect(result.current.isBusy).toBe(false);
    expect(result.current.isShown).toBe(true);
    const kept = deferred();
    act(() => result.current.settle(kept.promise));
    await act(async () => {
      kept.resolve();
      await kept.promise;
    });
    expect(result.current.isShown).toBe(false);
  });

  it("refuses to cancel while busy, and cancels when idle", () => {
    const onCancel = vi.fn();
    const { result, rerender } = renderHook(
      ({ isLoading }: { readonly isLoading: boolean }) =>
        useConfirmDialog({ defaultOpen: true, isLoading, onCancel }),
      { initialProps: { isLoading: true } },
    );
    act(() => result.current.cancel());
    expect(onCancel).not.toHaveBeenCalled();
    expect(result.current.isShown).toBe(true);
    rerender({ isLoading: false });
    act(() => result.current.cancel());
    expect(onCancel).toHaveBeenCalledOnce();
    expect(result.current.isShown).toBe(false);
  });

  it("leaves a controlled dialog's state to its owner", () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useConfirmDialog({ isOpen: true, onOpenChange }));
    act(() => result.current.settle(undefined));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(result.current.isShown).toBe(true);
  });
});

describe("useConfirmAnswer", () => {
  it("unlocks once the typed name matches, and asks no name when none is given", () => {
    const { result } = renderHook(() =>
      useConfirmAnswer({ isShown: true, name: "Acme", asksReason: false }),
    );
    expect(result.current.isUnlocked).toBe(false);
    expect(result.current.nameField?.label).toBe("Type “Acme” to confirm");
    act(() => result.current.nameField?.onChange(" acme "));
    expect(result.current.isUnlocked).toBe(true);
    expect(result.current.check()).toBe(true);
    const nameless = renderHook(() => useConfirmAnswer({ isShown: true, asksReason: false }));
    expect(nameless.result.current.nameField).toBeUndefined();
    expect(nameless.result.current.isUnlocked).toBe(true);
  });

  it("shows a reason's problem until it changes, and hands on the reason trimmed", () => {
    const { result } = renderHook(() =>
      useConfirmAnswer({ isShown: true, asksReason: true, reason: { minLength: 5 } }),
    );
    let passed = true;
    act(() => {
      passed = result.current.check();
    });
    expect(passed).toBe(false);
    expect(result.current.reasonField.problem).toBe("required");
    act(() => result.current.reasonField.onChange("  billing error  "));
    expect(result.current.reasonField.problem).toBeUndefined();
    expect(result.current.check()).toBe(true);
    expect(result.current.reasonText).toBe("billing error");
  });

  it("starts empty at each opening", () => {
    const { result, rerender } = renderHook(
      ({ isShown }: { readonly isShown: boolean }) =>
        useConfirmAnswer({ isShown, name: "Acme", asksReason: true }),
      { initialProps: { isShown: true } },
    );
    act(() => {
      result.current.nameField?.onChange("Acme");
      result.current.reasonField.onChange("A reason");
    });
    rerender({ isShown: false });
    rerender({ isShown: true });
    expect(result.current.nameField?.value).toBe("");
    expect(result.current.reasonField.value).toBe("");
    expect(result.current.isUnlocked).toBe(false);
  });
});

describe("useReasonField", () => {
  it("words the field from the catalogue, or from the rule", () => {
    const plain = renderHook(() => useReasonField({}));
    expect(plain.result.current).toMatchObject({
      label: "Reason",
      isRequired: true,
      maxLength: 500,
      message: undefined,
    });
    const ruled = renderHook(() =>
      useReasonField({
        rule: { label: "Why", isRequired: false, minLength: 10, maxLength: 80 },
        problem: "too-short",
      }),
    );
    expect(ruled.result.current).toMatchObject({ label: "Why", isRequired: false, maxLength: 80 });
    expect(ruled.result.current.message).toContain("10");
    const missing = renderHook(() => useReasonField({ problem: "required" }));
    expect(missing.result.current.message).toBe("Give a reason.");
  });
});

describe("useCostButton", () => {
  it("runs a free action at once, with no dialog", () => {
    const onAction = vi.fn();
    const { result } = renderHook(() =>
      useCostButton({ cost: "free", verb: "Save", onAction, showUndo: vi.fn() }),
    );
    expect(result.current.confirmation).toBe("none");
    expect(result.current.dialog).toBeUndefined();
    act(() => result.current.press());
    expect(onAction).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it("offers Undo once a reversible action has run", () => {
    const showUndo = vi.fn();
    const onUndo = vi.fn();
    const { result } = renderHook(() =>
      useCostButton({
        cost: "reversible",
        verb: "Archive",
        onAction: vi.fn(),
        undo: { message: "Archived", onUndo },
        showUndo,
      }),
    );
    act(() => result.current.press());
    expect(showUndo).toHaveBeenCalledExactlyOnceWith("Archived", { onUndo });
  });

  it("asks in the caller's words for people and money, and opens on the press", () => {
    const onAction = vi.fn();
    const { result } = renderHook(() =>
      useCostButton({
        cost: "money",
        verb: "Refund",
        onAction,
        confirm: { title: "Refund 420?", description: "To the card it was paid with." },
        showUndo: vi.fn(),
      }),
    );
    const { dialog } = result.current;
    expect(dialog?.kind).toBe("alert");
    expect(dialog?.props).toMatchObject({
      title: "Refund 420?",
      confirmLabel: "Refund",
      cancelLabel: "Cancel",
      tone: "default",
      isOpen: false,
    });
    act(() => result.current.press());
    expect(onAction).not.toHaveBeenCalled();
    expect(result.current.dialog?.props.isOpen).toBe(true);
  });

  it("asks for the name and a hold for an irreversible action, and why first when a reason is asked", () => {
    const hold = renderHook(() =>
      useCostButton({
        cost: "irreversible",
        verb: "Delete project",
        onAction: vi.fn(),
        confirm: { title: "Delete Acme?", description: "It is gone for good.", name: "Acme" },
        showUndo: vi.fn(),
      }),
    );
    expect(hold.result.current.dialog?.kind).toBe("hold");
    expect(hold.result.current.dialog?.props).toMatchObject({
      name: "Acme",
      confirmLabel: "Delete project",
    });
    const reason = renderHook(() =>
      useCostButton({
        cost: "people",
        verb: "Suspend",
        onAction: vi.fn(),
        reason: {},
        showUndo: vi.fn(),
      }),
    );
    expect(reason.result.current.dialog?.kind).toBe("reason");
    expect(reason.result.current.dialog?.props).toMatchObject({
      title: "Suspend?",
      tone: "default",
    });
  });

  it("refuses a step-up with no provider above it", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() =>
      renderHook(() =>
        useCostButton({
          cost: "money",
          verb: "Pay",
          onAction: vi.fn(),
          isStepUpRequired: true,
          confirm: { title: "Pay?", description: "SAR 10" },
          showUndo: vi.fn(),
        }),
      ),
    ).toThrow("StepUpProvider");
    vi.restoreAllMocks();
  });
});
