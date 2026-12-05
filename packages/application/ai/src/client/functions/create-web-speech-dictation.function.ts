/**
 * Stackra file contract:
 * Purpose: `createWebSpeechDictation(engine, locale)`, the browser's dictation adapter: Web Speech with
 *          `processLocally`, so the words are recognised on the device and no audio leaves it; it yields the interim
 *          and final words until the signal aborts or the engine ends.
 * Boundary: on the device only. It resolves to `undefined` when the engine is missing, has no on-device check, or the
 *           language is not installed on the device, or when the recogniser's prototype does not define
 *           `processLocally` (assigning an unknown property would only make an expando); a session in another language
 *           than the one checked, or with a signal already aborted, is refused before the microphone opens. The browser's own cloud recognition sends audio to a provider the product never chose
 *           (ADR 0538 decision 26), so this adapter never falls back to it. No audio is kept or logged; only the words
 *           are yielded.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 to 27); STA-3328.
 */
import { resultStream } from "#client/functions/result-stream.function";
import type { WebSpeechEngine } from "#client/types/web-speech-engine.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/** One Web Speech result event, as the adapter reads it. */
interface ResultEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<
    ArrayLike<{ readonly transcript: string }> & { readonly isFinal: boolean }
  >;
}

/**
 * The on-device Web Speech adapter, or `undefined` when this device cannot recognise the language locally.
 *
 * @param engine - the browser's `SpeechRecognition` class, or `undefined` where there is none.
 * @param locale - the language to check for, such as `ar-EG`.
 * @returns the adapter, marked `onDevice: true`.
 * @example
 * const dictation = await createWebSpeechDictation(globalThis.SpeechRecognition, "ar-EG");
 */
export async function createWebSpeechDictation(
  engine: WebSpeechEngine | undefined,
  locale: string,
): Promise<DictationPort | undefined> {
  if (engine?.available === undefined) return undefined;
  // A recogniser that does not know the property would only grow an expando on assignment and recognise in the cloud:
  // the support must be on its prototype (re-review R-L4).
  if (!("processLocally" in engine.prototype)) return undefined;
  const state = await engine.available({ langs: [locale], processLocally: true });
  if (state !== "available") return undefined;
  return {
    onDevice: true,
    start: ({ locale: lang, signal }) => {
      const stream = resultStream<{ text: string; final: boolean }>();
      // A signal already aborted never opens the microphone.
      if (signal.aborted) {
        stream.end();
        return stream.results;
      }
      // Only the language checked as installed on the device may run.
      if (lang !== locale) {
        stream.fail(new Error("locale_not_on_device"));
        return stream.results;
      }
      const Recognition = engine;
      const session = new Recognition();
      session.lang = lang;
      session.interimResults = true;
      session.continuous = true;
      session.processLocally = true;
      session.addEventListener("result", ((event: ResultEvent) => {
        for (let at = event.resultIndex; at < event.results.length; at += 1) {
          const result = event.results[at];
          const text = result?.[0]?.transcript ?? "";
          if (result !== undefined && text !== "") stream.push({ text, final: result.isFinal });
        }
      }) as never);
      session.addEventListener("error", ((event: { readonly error?: string }) =>
        stream.fail(new Error(event.error ?? "dictation_failed"))) as never);
      session.addEventListener("end", () => stream.end());
      signal.addEventListener("abort", () => session.abort(), { once: true });
      session.start();
      return stream.results;
    },
  };
}
