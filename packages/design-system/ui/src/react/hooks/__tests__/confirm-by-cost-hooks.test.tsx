/**
 * Stackra file contract:
 * Purpose: proves the confirm-by-cost hooks the web and native runtimes share: `usePressAgain` arms, re-arms (which
 *          restarts its clock), disarms, and disarms by itself after its time; `useHoldPress` runs `onComplete` only
 *          once a press is held for its whole duration, never after an early release, a disabled press or an unmount;
 *          `useUnsavedGuard` lets a clean overlay close, asks before a dirty one does, drops the work and closes on
 *          confirm and keeps it on cancel; `StepUpProvider` hands `useStepUp` the product's step-up, which is
 *          undefined outside one.
 * Boundary: the hooks through `renderHook` in jsdom, on a fake clock where time matters.
 * Runtime: browser
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0022 (test placement); STA-3049 (confirm by cost).
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import { StepUpProvider } from "#react/hooks/step-up-provider";
import { useHoldPress } from "#react/hooks/use-hold-press";
import { usePressAgain } from "#react/hooks/use-press-again";
import { useStepUp } from "#react/hooks/use-step-up";
import { useUnsavedGuard } from "#react/hooks/use-unsaved-guard";

describe("usePressAgain", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("arms, and disarms by itself once its time runs out", () => {
    const { result } = renderHook(() => usePressAgain(4000));
    expect(result.current.isArmed).toBe(false);
    act(() => result.current.arm());
    expect(result.current.isArmed).toBe(true);
    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(result.current.isArmed).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.isArmed).toBe(false);
  });

  it("restarts its clock when armed again, and disarms on demand", () => {
    const { result } = renderHook(() => usePressAgain(1000));
    act(() => result.current.arm());
    act(() => {
      vi.advanceTimersByTime(800);
    });
    act(() => result.current.arm());
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(result.current.isArmed).toBe(true);
    act(() => result.current.disarm());
    expect(result.current.isArmed).toBe(false);
  });
});

describe("useHoldPress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("completes only once held for its whole duration", () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() =>
      useHoldPress({ duration: 1500, isEnabled: true, onComplete }),
    );
    act(() => result.current.start());
    expect(result.current.isHolding).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1499);
    });
    expect(onComplete).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledOnce();
    expect(result.current.isHolding).toBe(false);
  });

  it("runs nothing after an early release, and a second start while holding does not restart it", () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() =>
      useHoldPress({ duration: 1500, isEnabled: true, onComplete }),
    );
    act(() => result.current.start());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.start());
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onComplete).toHaveBeenCalledOnce();
    act(() => result.current.start());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.stop());
    expect(result.current.isHolding).toBe(false);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it("does not start while not enabled, and stops its clock on unmount", () => {
    const onComplete = vi.fn();
    const { result, rerender, unmount } = renderHook(
      ({ isEnabled }: { isEnabled: boolean }) =>
        useHoldPress({ duration: 1500, isEnabled, onComplete }),
      { initialProps: { isEnabled: false } },
    );
    act(() => result.current.start());
    expect(result.current.isHolding).toBe(false);
    rerender({ isEnabled: true });
    act(() => result.current.start());
    unmount();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe("useUnsavedGuard", () => {
  it("lets an overlay with nothing to lose close, and opens it", () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useUnsavedGuard({ isDirty: false, onOpenChange }));
    act(() => result.current.onOpenChange(false));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    act(() => result.current.onOpenChange(true));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(result.current.inlineConfirm.isOpen).toBe(false);
  });

  it("asks before a dirty overlay closes, keeps it on cancel, and drops the work and closes on confirm", () => {
    const onOpenChange = vi.fn();
    const onDiscard = vi.fn();
    const { result } = renderHook(() =>
      useUnsavedGuard({ isDirty: true, onOpenChange, onDiscard }),
    );
    act(() => result.current.onOpenChange(false));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(result.current.inlineConfirm.isOpen).toBe(true);
    act(() => result.current.inlineConfirm.onCancel());
    expect(result.current.inlineConfirm.isOpen).toBe(false);
    expect(onDiscard).not.toHaveBeenCalled();
    act(() => result.current.onOpenChange(false));
    act(() => result.current.inlineConfirm.onConfirm());
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(result.current.inlineConfirm.isOpen).toBe(false);
  });
});

describe("StepUpProvider and useStepUp", () => {
  it("hands the product's step-up to the hook, and nothing outside a provider", async () => {
    const onStepUp = vi.fn(() => Promise.resolve(true));
    const { result } = renderHook(() => useStepUp(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <StepUpProvider onStepUp={onStepUp}>{children}</StepUpProvider>
      ),
    });
    expect(await result.current?.()).toBe(true);
    expect(onStepUp).toHaveBeenCalledOnce();
    expect(renderHook(() => useStepUp()).result.current).toBeUndefined();
  });
});
