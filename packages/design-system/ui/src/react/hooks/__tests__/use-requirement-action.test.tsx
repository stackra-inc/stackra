/**
 * Stackra file contract:
 * Purpose: proves `useRequirementAction` marks an action pending until its promise settles, resolves `ok` with the
 *          task's value, marks a rejected action failed without rejecting itself, clears the failure when the next
 *          action starts, and clears it on `reset`.
 * Boundary: the hook through `renderHook` in jsdom.
 * Runtime: browser
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";

import { useRequirementAction } from "#react/hooks/use-requirement-action";

describe("useRequirementAction", () => {
  it("keeps the action pending until it settles and resolves its value", async () => {
    let settle: ((value: string) => void) | undefined;
    const { result } = renderHook(() => useRequirementAction());
    let outcome: Promise<{ ok: boolean; value: string | undefined }> | undefined;
    act(() => {
      outcome = result.current.run(
        "support",
        () =>
          new Promise<string>((resolve) => {
            settle = resolve;
          }),
      );
    });
    expect(result.current.pending).toBe("support");
    await act(async () => settle?.("conv_1"));
    await expect(outcome).resolves.toEqual({ ok: true, value: "conv_1" });
    expect(result.current.pending).toBeNull();
    expect(result.current.failed).toBeNull();
  });

  it("marks a rejected action failed, clears it on the next run and on reset", async () => {
    const { result } = renderHook(() => useRequirementAction());
    await act(async () => {
      await expect(
        result.current.run("start", () => Promise.reject(new Error("server text"))),
      ).resolves.toEqual({ ok: false, value: undefined });
    });
    expect(result.current.failed).toBe("start");
    await act(async () => {
      await result.current.run("check", () => Promise.resolve(undefined));
    });
    expect(result.current.failed).toBeNull();
    await act(async () => {
      await result.current.run("complete", () => Promise.reject(new Error("no")));
    });
    expect(result.current.failed).toBe("complete");
    act(() => result.current.reset());
    expect(result.current.failed).toBeNull();
  });
});
