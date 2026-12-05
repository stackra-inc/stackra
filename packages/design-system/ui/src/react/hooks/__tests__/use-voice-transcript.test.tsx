/**
 * Stackra file contract:
 * Purpose: proves `useVoiceTranscript`, the transcript mode every runtime's `VoiceInput` shares (STA-3328): with no
 *          transcriber it stays out of the way; a start listens, shows the interim words as `heard`, hands each final
 *          phrase to `onTranscript` and clears `heard`; a stop aborts the transcriber's signal; the transcriber's end
 *          returns to idle; a refused microphone is `denied` and any other failure `error`; and an unmount aborts.
 * Boundary: jsdom; the transcriber is a fake whose results the test pushes. No microphone, no audio.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0538 (decision 25); STA-3328.
 */
// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";

import { scriptedTranscriber } from "#react/hooks/__tests__/scripted-transcriber";
import { useVoiceTranscript } from "#react/hooks/use-voice-transcript";

/** A scripted transcriber with `act`-wrapped controls. */
function fakeTranscriber() {
  const fake = scriptedTranscriber();
  return {
    transcriber: fake.transcriber,
    signals: fake.signals,
    say: async (text: string, final: boolean) => act(async () => fake.say({ text, final })),
    end: async (error?: unknown) => act(async () => fake.end(error)),
  };
}

describe("useVoiceTranscript", () => {
  it("stays out of the way without a transcriber", () => {
    const { result } = renderHook(() => useVoiceTranscript(undefined, "en", vi.fn()));
    expect(result.current.status).toBeUndefined();
  });

  it("listens, shows interim words and hands each final phrase over", async () => {
    const fake = fakeTranscriber();
    const onTranscript = vi.fn();
    const { result } = renderHook(() =>
      useVoiceTranscript(fake.transcriber, "ar-EG", onTranscript),
    );
    expect(result.current.status).toBe("idle");
    await act(async () => result.current.setListening(true));
    expect(result.current.status).toBe("listening");
    await fake.say("مرحبا", false);
    expect(result.current.heard).toBe("مرحبا");
    await fake.say("مرحبا بكم", true);
    expect(onTranscript).toHaveBeenCalledWith("مرحبا بكم");
    expect(result.current.heard).toBe("");
    await fake.end();
    expect(result.current.status).toBe("idle");
  });

  it("aborts the transcriber when stopped and when unmounted", async () => {
    const fake = fakeTranscriber();
    const { result, unmount } = renderHook(() =>
      useVoiceTranscript(fake.transcriber, "en", vi.fn()),
    );
    await act(async () => result.current.setListening(true));
    await act(async () => result.current.setListening(false));
    expect(fake.signals[0]?.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
    await act(async () => result.current.setListening(true));
    unmount();
    expect(fake.signals[1]?.aborted).toBe(true);
  });

  it.each([
    [Object.assign(new Error("no"), { name: "NotAllowedError" }), "denied"],
    [new Error("not-allowed"), "denied"],
    [new Error("network"), "error"],
  ] as const)("shows %s as %s", async (error, state) => {
    const fake = fakeTranscriber();
    const { result } = renderHook(() => useVoiceTranscript(fake.transcriber, "en", vi.fn()));
    await act(async () => result.current.setListening(true));
    await fake.end(error);
    expect(result.current.status).toBe(state);
  });

  it("returns to idle when the transcriber changes mid-session (review L3)", async () => {
    const first = fakeTranscriber();
    const second = fakeTranscriber();
    const { result, rerender } = renderHook(
      ({ source }) => useVoiceTranscript(source, "en", vi.fn()),
      { initialProps: { source: first.transcriber } },
    );
    await act(async () => result.current.setListening(true));
    expect(result.current.status).toBe("listening");
    await act(async () => rerender({ source: second.transcriber }));
    expect(first.signals[0]?.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
  });
});
