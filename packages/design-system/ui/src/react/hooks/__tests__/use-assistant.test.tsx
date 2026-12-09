/**
 * Stackra file contract:
 * Purpose: proves useAssistant answers the slot only where it is on and wanted, and useAssistantTask runs, stops and retries a task.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";
import { useAssistant } from "#react/hooks/use-assistant";
import { useAssistantTask } from "#react/hooks/use-assistant-task";

/** A slot that answers every task with `answer` (or never, with `pending`). */
function slotOf(run: AssistantSlot["run"], overrides: Partial<AssistantSlot> = {}): AssistantSlot {
  return {
    isEnabled: () => true,
    run,
    panel: { isOpen: false, question: undefined, open: vi.fn(), close: vi.fn() },
    ...overrides,
  };
}

describe("useAssistant", () => {
  it("is null without a slot, off, or unwanted", () => {
    const off = slotOf(vi.fn(), { isEnabled: ({ field }) => field !== "secret" });
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <AssistantContext.Provider value={off}>{children}</AssistantContext.Provider>
    );
    expect(renderHook(() => useAssistant()).result.current).toBeNull();
    expect(renderHook(() => useAssistant({ field: "note" }), { wrapper }).result.current).toBe(off);
    expect(
      renderHook(() => useAssistant({ field: "secret" }), { wrapper }).result.current,
    ).toBeNull();
    expect(renderHook(() => useAssistant({}, false), { wrapper }).result.current).toBeNull();
  });
});

describe("useAssistantTask", () => {
  it("runs to ready, stops back to idle and retries the last job", async () => {
    const { result } = renderHook(() => useAssistantTask<string>());
    const job = vi.fn(async () => "done");
    act(() => result.current.run(job));
    expect(result.current.status).toBe("working");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.result).toBe("done");
    act(() =>
      result.current.run(
        () =>
          new Promise<string>(() => {
            // never settles
          }),
      ),
    );
    act(() => result.current.stop());
    expect(result.current.status).toBe("idle");
    act(() => result.current.retry());
    expect(result.current.status).toBe("working");
  });

  it("keeps the error of a failed job", async () => {
    const { result } = renderHook(() => useAssistantTask<string>());
    act(() =>
      result.current.run(async () => {
        throw new Error("down");
      }),
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
  });
});
