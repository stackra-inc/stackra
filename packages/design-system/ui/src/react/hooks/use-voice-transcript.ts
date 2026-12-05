/**
 * Stackra file contract:
 * Purpose: `useVoiceTranscript(transcriber, locale, onTranscript)`, the transcript mode every runtime's `VoiceInput`
 *          shares: it listens through a `VoiceTranscriber`, keeps the interim words as `heard`, hands each final
 *          phrase to `onTranscript`, and reports the drawn state (idle, listening, denied or error) for the input to
 *          use as its controlled `status`.
 * Boundary: no drawing and no audio: only words cross. With no transcriber it returns no status, so the input stays a
 *           recorder. A stop, a new transcriber and an unmount abort the session's signal, so the microphone never
 *           stays open behind an idle button; a session that ends on its own returns to idle. A refusal (an error named
 *           `NotAllowedError` or `SecurityError`, or a Web Speech `not-allowed`) is `denied`, any other an error.
 *           Results that arrive after a stop are dropped.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (`native/` may import `#react/hooks/*`); ADR 0538 (decision 25); STA-3328.
 */
import { useEffect, useRef, useState } from "react";

import type { VoiceInputState } from "#contracts/enums/voice-input-state.enum";
import type { VoiceTranscriber } from "#contracts/types/voice-transcriber.type";

/** True when `error` is the microphone or recognition being refused. */
const isRefusal = (error: unknown) =>
  error instanceof Error &&
  (error.name === "NotAllowedError" ||
    error.name === "SecurityError" ||
    error.message === "not-allowed");

/**
 * Listens through a transcriber for a VoiceInput.
 *
 * @param transcriber - the source of words, or `undefined` for the recorder mode.
 * @param locale - the language to recognise, such as `ar-EG`.
 * @param onTranscript - called with each final phrase.
 * @returns the drawn state (none without a transcriber), the interim words and the start or stop request.
 * @example
 * const { status, heard, setListening } = useVoiceTranscript(dictation, "en", (text) => append(text));
 */
export function useVoiceTranscript(
  transcriber: VoiceTranscriber | undefined,
  locale: string,
  onTranscript: ((text: string) => void) | undefined,
): {
  readonly status: VoiceInputState | undefined;
  readonly heard: string;
  readonly setListening: (isListening: boolean) => void;
} {
  const [status, setStatus] = useState<VoiceInputState>("idle");
  const [heard, setHeard] = useState("");
  const session = useRef<AbortController | undefined>(undefined);
  const latest = useRef(onTranscript);
  useEffect(() => {
    latest.current = onTranscript;
  });
  // A new transcriber, or an unmount, closes the session.
  useEffect(() => {
    if (transcriber === undefined) return undefined;
    return () => {
      session.current?.abort();
      session.current = undefined;
      // The drawn state follows the closed session, so the button never says listening with the microphone shut.
      setStatus("idle");
      setHeard("");
    };
  }, [transcriber]);
  const stop = () => {
    session.current?.abort();
    session.current = undefined;
    setStatus("idle");
    setHeard("");
  };
  const start = (source: VoiceTranscriber) => {
    const controller = new AbortController();
    session.current = controller;
    setStatus("listening");
    setHeard("");
    void (async () => {
      try {
        for await (const result of source.start({ locale, signal: controller.signal })) {
          if (session.current !== controller) return;
          if (result.final) {
            setHeard("");
            latest.current?.(result.text);
          } else setHeard(result.text);
        }
        if (session.current === controller) stop();
      } catch (error) {
        if (session.current !== controller) return;
        session.current = undefined;
        setHeard("");
        setStatus(isRefusal(error) ? "denied" : "error");
      }
    })();
  };
  return {
    status: transcriber === undefined ? undefined : status,
    heard,
    setListening: (isListening) => {
      if (transcriber === undefined) return;
      if (isListening && session.current === undefined) start(transcriber);
      else if (!isListening) stop();
    },
  };
}
