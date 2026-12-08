/**
 * Stackra file contract:
 * Purpose: proves the shared step-up hooks: `useStepUpFlow` confirms and closes on a passkey that proves the person,
 *          says so when it fails, sends a code, clears a wrong one and confirms the right one, says so when the code
 *          cannot be sent, and drops an answer that comes back after the person gave up; `useStepUpPrompt` opens the
 *          dialog and answers true once confirmed, false when the person gives up or a newer prompt takes over.
 * Boundary: the hooks through `renderHook` in jsdom, with the catalogue's English words.
 * Runtime: browser
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0022 (test placement); STA-3799.
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";

import { useStepUpFlow } from "#react/hooks/use-step-up-flow";
import { useStepUpPrompt } from "#react/hooks/use-step-up-prompt";

/** A promise of a passkey's answer and the means to give it from the test. */
function deferred(): {
  readonly promise: Promise<boolean>;
  readonly answer: (value: boolean) => void;
} {
  const handles: { answer?: (value: boolean) => void } = {};
  const promise = new Promise<boolean>((resolve) => {
    handles.answer = resolve;
  });
  return { promise, answer: (value) => handles.answer?.(value) };
}

describe("useStepUpFlow", () => {
  it("confirms and closes once the passkey proves the person", async () => {
    const onConfirmed = vi.fn();
    const onOpenChange = vi.fn();
    const { result } = renderHook(() =>
      useStepUpFlow({ isOpen: true, onOpenChange, onPasskey: async () => true, onConfirmed }),
    );
    expect(result.current.words.title).toBe("Confirm it's you");
    expect([result.current.hasPasskey, result.current.hasCode]).toEqual([true, false]);
    await act(async () => {
      result.current.tryPasskey();
    });
    expect(onConfirmed).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("says so when the passkey fails", async () => {
    const { result } = renderHook(() => useStepUpFlow({ isOpen: true, onPasskey: () => false }));
    await act(async () => {
      result.current.tryPasskey();
    });
    expect(result.current.problem).toBe(
      "Your passkey didn't confirm it. Try again, or use a code.",
    );
    expect(result.current.pending).toBeUndefined();
  });

  it("sends a code, clears a wrong one and confirms the right one", async () => {
    const onConfirmed = vi.fn();
    const { result } = renderHook(() =>
      useStepUpFlow({
        isOpen: true,
        onSendCode: async () => undefined,
        onVerifyCode: async (code) => code === "123456",
        codeDestination: "s•••@example.com",
        onConfirmed,
      }),
    );
    await act(async () => {
      result.current.sendCode();
    });
    expect(result.current.phase).toBe("code");
    expect(result.current.words.codeSent).toBe("We sent a code to ⁨s•••@example.com⁩.");
    act(() => result.current.setCode("000000"));
    await act(async () => {
      result.current.verify("000000");
    });
    expect(result.current.problem).toBe("That code isn't right. Try again.");
    expect(result.current.code).toBe("");
    await act(async () => {
      result.current.verify("123456");
    });
    expect(onConfirmed).toHaveBeenCalledOnce();
  });

  it("says so when the code cannot be sent, and stays on the choice", async () => {
    const { result } = renderHook(() =>
      useStepUpFlow({
        isOpen: true,
        onSendCode: () => Promise.reject(new Error("smtp")),
        onVerifyCode: () => true,
      }),
    );
    await act(async () => {
      result.current.sendCode();
    });
    expect(result.current.problem).toBe("The code couldn't be sent. Try again.");
    expect(result.current.phase).toBe("choose");
  });

  it("drops a passkey answer that comes back after the person gave up", async () => {
    const passkey = deferred();
    const onConfirmed = vi.fn();
    const onCancel = vi.fn();
    const { result } = renderHook(() =>
      useStepUpFlow({ isOpen: true, onPasskey: () => passkey.promise, onConfirmed, onCancel }),
    );
    act(() => result.current.tryPasskey());
    act(() => result.current.cancel());
    await act(async () => {
      passkey.answer(true);
      await passkey.promise;
    });
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirmed).not.toHaveBeenCalled();
  });
});

describe("useStepUpPrompt", () => {
  it("opens the dialog and answers true once the person is confirmed", async () => {
    const { result } = renderHook(() => useStepUpPrompt());
    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = result.current.prompt();
    });
    expect(result.current.dialog.isOpen).toBe(true);
    act(() => result.current.dialog.onConfirmed?.());
    await expect(answer).resolves.toBe(true);
    expect(result.current.dialog.isOpen).toBe(false);
  });

  it("answers false when the person gives up, or when a newer prompt takes over", async () => {
    const { result } = renderHook(() => useStepUpPrompt());
    let first: Promise<boolean> = Promise.resolve(true);
    let second: Promise<boolean> = Promise.resolve(true);
    act(() => {
      first = result.current.prompt();
    });
    act(() => {
      second = result.current.prompt();
    });
    await expect(first).resolves.toBe(false);
    act(() => result.current.dialog.onCancel?.());
    await expect(second).resolves.toBe(false);
  });
});
