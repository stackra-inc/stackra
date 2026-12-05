/**
 * Stackra file contract:
 * Purpose: proves the web VoiceInput starts and stops a recorder from its toggle (`aria-pressed`, named for the next
 *          press), shows the level while listening, announces each state, waits in "Processing" while `onRecord`
 *          runs, cancels on Escape, and says when the microphone is refused. Controlled by `isListening`, it draws
 *          the listening state and the words heard from its props alone, never touching the recorder, and a press
 *          asks the app through `onListeningChange`; uncontrolled, it reports each start and stop the same way.
 *          `status` draws any state, such as denied, the same way.
 * Boundary: jsdom with real HeroUI; the recorder is the mock driver.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); WCAG 2.2 SC 4.1.2, 4.1.3; STA-1371 (wave D); STA-3211.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { createMockVoiceRecorder } from "#core/functions/create-mock-voice-recorder.function";
import { scriptedTranscriber } from "#react/hooks/__tests__/scripted-transcriber";
import { VoiceInput } from "#react/voice-input/voice-input";

/** Lets the recorder's promises settle inside `act`. */
const settle = () => act(async () => {});

describe("VoiceInput (web)", () => {
  it("records, shows the level and hands the recording over", async () => {
    vi.useFakeTimers();
    const pending: { finish?: () => void } = {};
    const onRecord = vi.fn(
      () =>
        new Promise<undefined>((resolve) => {
          pending.finish = () => resolve(undefined);
        }),
    );
    const onStateChange = vi.fn();
    const { container } = render(
      <VoiceInput
        recorder={createMockVoiceRecorder()}
        onRecord={onRecord}
        onStateChange={onStateChange}
      />,
    );
    const button = screen.getByRole("button", { name: "Start recording" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button);
    await settle();
    const stop = screen.getByRole("button", { name: "Stop recording" });
    expect(stop.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toContain("Listening…");
    act(() => vi.advanceTimersByTime(400));
    expect(container.querySelectorAll("[data-slot=voice-level] > span")).toHaveLength(5);
    fireEvent.click(stop);
    await settle();
    expect(onRecord).toHaveBeenCalledWith(expect.objectContaining({ mimeType: "audio/mock" }));
    expect(screen.getByRole("status").textContent).toBe("Processing…");
    await act(async () => pending.finish?.());
    expect(screen.getByRole("status").textContent).toBe("Press the microphone to speak");
    expect(onStateChange.mock.calls.map(([state]) => state)).toEqual([
      "requesting",
      "listening",
      "processing",
      "idle",
    ]);
    vi.useRealTimers();
  });

  it("cancels on Escape and says so", async () => {
    const onRecord = vi.fn();
    render(<VoiceInput recorder={createMockVoiceRecorder()} onRecord={onRecord} />);
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    await settle();
    fireEvent.keyDown(screen.getByRole("button", { name: "Stop recording" }), { key: "Escape" });
    expect(screen.getByRole("status").textContent).toBe("Recording cancelled");
    expect(onRecord).not.toHaveBeenCalled();
  });

  it("says when the microphone is refused", async () => {
    render(
      <VoiceInput recorder={createMockVoiceRecorder({ deny: true })} label="Dictate a reply" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Dictate a reply" }));
    await settle();
    expect(screen.getByRole("status").textContent).toContain("Microphone access is blocked");
  });

  it("draws listening from isListening without touching the recorder (STA-3211)", () => {
    const recorder = createMockVoiceRecorder();
    const start = vi.spyOn(recorder, "start");
    const onListeningChange = vi.fn();
    const { container, rerender } = render(
      <VoiceInput
        recorder={recorder}
        isListening
        heard="احجز غرفة الاجتماعات"
        onListeningChange={onListeningChange}
      />,
    );
    const stop = screen.getByRole("button", { name: "Stop recording" });
    expect(stop.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toContain("Listening…");
    expect(container.querySelectorAll("[data-slot=voice-level] > span")).toHaveLength(5);
    // The words heard sit outside the live status, so a screen reader is not read each word, and take their own
    // direction from their text.
    const heard = container.querySelector("[data-slot=voice-heard]");
    expect(heard?.textContent).toBe("احجز غرفة الاجتماعات");
    expect(heard?.getAttribute("dir")).toBe("auto");
    expect(screen.getByRole("status").textContent).not.toContain("احجز");
    // A press asks the app; the drawn state waits for the prop.
    fireEvent.click(stop);
    expect(onListeningChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeTruthy();
    // Escape asks to stop too.
    fireEvent.keyDown(stop, { key: "Escape" });
    expect(onListeningChange).toHaveBeenLastCalledWith(false);
    rerender(<VoiceInput recorder={recorder} isListening={false} heard="احجز" />);
    expect(
      screen.getByRole("button", { name: "Start recording" }).getAttribute("aria-pressed"),
    ).toBe("false");
    expect(container.querySelector("[data-slot=voice-heard]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    expect(start).not.toHaveBeenCalled();
  });

  it("asks to start from a controlled press and reports uncontrolled starts and stops (STA-3211)", async () => {
    const onListeningChange = vi.fn();
    const { unmount } = render(
      <VoiceInput
        recorder={createMockVoiceRecorder()}
        isListening={false}
        onListeningChange={onListeningChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    expect(onListeningChange).toHaveBeenCalledWith(true);
    unmount();
    onListeningChange.mockClear();
    render(
      <VoiceInput recorder={createMockVoiceRecorder()} onListeningChange={onListeningChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
    await settle();
    expect(onListeningChange.mock.calls).toEqual([[true], [false]]);
  });

  it("draws the denied state from status without a microphone (STA-3211)", () => {
    const recorder = createMockVoiceRecorder();
    const start = vi.spyOn(recorder, "start");
    const onListeningChange = vi.fn();
    render(
      <VoiceInput recorder={recorder} status="denied" onListeningChange={onListeningChange} />,
    );
    expect(screen.getByRole("status").textContent).toContain("Microphone access is blocked");
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    expect(onListeningChange).toHaveBeenCalledWith(true);
    expect(start).not.toHaveBeenCalled();
  });
});

describe("VoiceInput (web), transcript mode", () => {
  it("dictates through the transcriber, shows the words heard and hands the final phrase over", async () => {
    const fake = scriptedTranscriber();
    const transcriber = fake.transcriber;
    const onTranscript = vi.fn();
    const onRecord = vi.fn();
    render(
      <VoiceInput transcriber={transcriber} onTranscript={onTranscript} onRecord={onRecord} />,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start recording" })));
    await act(async () => fake.say({ text: "Where is", final: false }));
    expect(screen.getByText("Where is")).toBeTruthy();
    await act(async () => fake.say({ text: "Where is order 1042", final: true }));
    expect(onTranscript).toHaveBeenCalledWith("Where is order 1042");
    expect(onRecord).not.toHaveBeenCalled();
  });
});
