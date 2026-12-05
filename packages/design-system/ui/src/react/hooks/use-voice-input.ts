/**
 * Stackra file contract:
 * Purpose: `useVoiceInput`, the VoiceInput's behaviour shared by web and native: drives a `VoiceRecorderPort` through
 *          `nextVoiceInputState` and hands back the state, the input level, whether the last take was cancelled, and
 *          `press` (start, or stop while listening, or cancel while asking) and `cancel`. Given `status` or
 *          `isListening`, it is controlled: the state comes from the prop (`status` wins, so a page can draw denied or
 *          processing too), and `press` and `cancel` only ask the app through `onListeningChange`. Uncontrolled,
 *          `onListeningChange` hears `true` when a press asks for the microphone and `false` when listening ends:
 *          stopped, cancelled, refused, failed or unmounted.
 * Boundary: no drawing. A start answered after a cancel is dropped (the driver is cancelled again); the recorder is
 *           cancelled on unmount. A refusal named `NotAllowedError` or `SecurityError` is `denied`, any other an error.
 *           Controlled, the recorder is never started, so nothing asks for the microphone; a switch to controlled
 *           while asking or listening cancels the recorder, so the microphone never stays on behind an idle drawing.
 *           The callbacks are read from the latest render, so a promise that settles later calls the current ones.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (`native/` may import `#react/hooks/*`); STA-1371 (wave D, owner approval
 *          2026-10-30); STA-3211 (controlled listening).
 */
import { useEffect, useRef, useState } from "react";

import type { VoiceInputState } from "#contracts/enums/voice-input-state.enum";
import type { VoiceRecorderPort } from "#contracts/ports/voice-recorder.port";
import type { VoiceInputContractProps } from "#contracts/types/voice-input-contract-props.type";
import type { VoiceInputEvent } from "#contracts/types/voice-input-event.type";
import type { VoiceRecording } from "#contracts/types/voice-recording.type";
import { nextVoiceInputState } from "#core/functions/next-voice-input-state.function";

/** True when `error` is the microphone being refused. */
const isRefusal = (error: unknown) =>
  error instanceof Error && (error.name === "NotAllowedError" || error.name === "SecurityError");

/** True while the microphone is asked for or open: the states `onListeningChange` reports as listening. */
const isWorking = (state: VoiceInputState) => state === "requesting" || state === "listening";

/** The callbacks and the mode as of the latest render, read by work that settles later. */
type Latest = {
  readonly onRecord: ((recording: VoiceRecording) => void | Promise<void>) | undefined;
  readonly onStateChange: ((state: VoiceInputState) => void) | undefined;
  readonly onListeningChange: ((isListening: boolean) => void) | undefined;
  readonly isControlled: boolean;
};

/**
 * Drives a voice recorder for a VoiceInput.
 *
 * @param recorder - the driver that records
 * @param onRecord - called with each finished recording
 * @param onStateChange - called with each new state of the recorder
 * @param control - `status` or `isListening` to control the state, and `onListeningChange` to hear starts and stops
 * @returns the state, the level, whether the last take was cancelled, and the press and cancel functions
 */
export function useVoiceInput(
  recorder: VoiceRecorderPort,
  onRecord?: (recording: VoiceRecording) => void | Promise<void>,
  onStateChange?: (state: VoiceInputState) => void,
  control: Pick<VoiceInputContractProps, "isListening" | "status" | "onListeningChange"> = {},
): {
  readonly state: VoiceInputState;
  readonly level: number;
  readonly isCancelled: boolean;
  readonly press: () => void;
  readonly cancel: () => void;
} {
  const { isListening, status, onListeningChange } = control;
  // The drawn state when controlled: `status` wins; `isListening` draws listening or idle.
  const drawn: VoiceInputState | undefined =
    status ?? (isListening === undefined ? undefined : isListening ? "listening" : "idle");
  const isControlled = drawn !== undefined;

  const [state, setState] = useState<VoiceInputState>("idle");
  const [level, setLevel] = useState(0);
  const [isCancelled, setCancelled] = useState(false);
  const current = useRef<VoiceInputState>("idle");
  const latest = useRef<Latest>({ onRecord, onStateChange, onListeningChange, isControlled });
  useEffect(() => {
    latest.current = { onRecord, onStateChange, onListeningChange, isControlled };
  });

  // On unmount (or a new recorder) the microphone closes; an uncontrolled app that heard listening begin hears it end.
  useEffect(
    () => () => {
      recorder.cancel();
      if (isWorking(current.current) && !latest.current.isControlled)
        latest.current.onListeningChange?.(false);
      current.current = "idle";
    },
    [recorder],
  );

  // Taken under control while asking or listening: close the microphone, so nothing records behind the drawing.
  useEffect(() => {
    if (!isControlled || !isWorking(current.current)) return;
    recorder.cancel();
    // Back to idle without a word to the app, which owns the state now.
    current.current = "idle";
    setState("idle");
    setLevel(0);
  }, [isControlled, recorder]);

  const send = (event: VoiceInputEvent) => {
    const previous = current.current;
    const next = nextVoiceInputState(previous, event);
    if (next === previous) return;
    current.current = next;
    setState(next);
    if (next !== "listening") setLevel(0);
    // Controlled, the app owns the state: a recording that settles after the switch tells it nothing.
    if (latest.current.isControlled) return;
    latest.current.onStateChange?.(next);
    // Uncontrolled, the app hears the press ask and listening end, the same signal a controlled press sends.
    if (!isWorking(previous) && isWorking(next)) latest.current.onListeningChange?.(true);
    else if (isWorking(previous) && !isWorking(next)) latest.current.onListeningChange?.(false);
  };

  const cancel = () => {
    if (!isWorking(current.current)) return;
    recorder.cancel();
    send("cancel");
    setCancelled(true);
  };

  const start = () => {
    setCancelled(false);
    send("start");
    recorder
      .start((next) => setLevel(next))
      .then(
        () => {
          // A grant that comes after a cancel or a switch to controlled is closed at once.
          if (current.current === "requesting") send("granted");
          else recorder.cancel();
        },
        (error: unknown) => send(isRefusal(error) ? "denied" : "failed"),
      );
  };

  const stop = () => {
    send("stop");
    recorder
      .stop()
      .then((recording) => latest.current.onRecord?.(recording))
      .then(
        () => send("processed"),
        () => send("failed"),
      );
  };

  const press = () => {
    if (current.current === "listening") stop();
    else if (current.current === "requesting") cancel();
    else if (current.current !== "processing") start();
  };

  // Controlled: the prop is the state, and a press or a cancel is a request the app answers by changing the prop.
  // The hooks above still run, so a VoiceInput may move between the two modes without breaking the hook order.
  if (drawn !== undefined) {
    return {
      state: drawn,
      level: 0,
      isCancelled: false,
      // While the app processes a take a press does nothing, as uncontrolled.
      press: () => {
        if (drawn !== "processing") onListeningChange?.(!isWorking(drawn));
      },
      cancel: () => {
        if (isWorking(drawn)) onListeningChange?.(false);
      },
    };
  }

  return { state, level, isCancelled, press, cancel };
}
