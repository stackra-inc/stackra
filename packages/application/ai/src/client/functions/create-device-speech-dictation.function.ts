/**
 * Stackra file contract:
 * Purpose: `createDeviceSpeechDictation(module)`, the phone's dictation adapter: the iOS or Android recogniser asked
 *          for on-device recognition only, yielding the interim and final words until the signal aborts or the
 *          recogniser ends.
 * Boundary: on the device only: it returns `undefined` when there is no module, the device cannot recognise locally,
 *           or the locale is not installed for on-device recognition (review M1), and always starts with
 *           `requiresOnDeviceRecognition: true`; a session in another locale, or with a signal already aborted, never
 *           starts. The app pins a module that enforces the flag (`DeviceSpeechModule`). No audio is kept or logged;
 *           only the words are yielded. Each session removes its listeners when it ends.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 to 27); ADR 0478 (decision 2: the app installs the module); STA-3328.
 */
import { resultStream } from "#client/functions/result-stream.function";
import type { DeviceSpeechModule } from "#client/types/device-speech-module.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/**
 * The on-device phone adapter, or `undefined` when this phone cannot recognise locally.
 *
 * @param module - the app's speech recogniser module, or `undefined` where none is installed.
 * @param locale - the language to recognise, which must be installed for on-device recognition.
 * @returns the adapter, marked `onDevice: true`.
 * @example
 * const dictation = await createDeviceSpeechDictation(ExpoSpeechRecognitionModule, "ar-EG");
 */
export async function createDeviceSpeechDictation(
  module: DeviceSpeechModule | undefined,
  locale: string,
): Promise<DictationPort | undefined> {
  if (module === undefined || !module.supportsOnDeviceRecognition()) return undefined;
  const { installedLocales } = await module.getSupportedLocales();
  if (!installedLocales.includes(locale)) return undefined;
  return {
    onDevice: true,
    start: ({ locale: lang, signal }) => {
      const stream = resultStream<{ text: string; final: boolean }>();
      // A signal already aborted never opens the microphone; only the installed locale may run.
      if (signal.aborted) {
        stream.end();
        return stream.results;
      }
      if (lang !== locale) {
        stream.fail(new Error("locale_not_on_device"));
        return stream.results;
      }
      const subscriptions = [
        module.addListener("result", ((event: {
          readonly isFinal: boolean;
          readonly results: readonly { readonly transcript: string }[];
        }) => {
          const text = event.results[0]?.transcript ?? "";
          if (text !== "") stream.push({ text, final: event.isFinal });
        }) as never),
        module.addListener("error", ((event: { readonly error?: string }) =>
          stream.fail(new Error(event.error ?? "dictation_failed"))) as never),
        module.addListener("end", (() => {
          for (const subscription of subscriptions) subscription.remove();
          stream.end();
        }) as never),
      ];
      signal.addEventListener("abort", () => module.abort(), { once: true });
      module.start({
        lang,
        interimResults: true,
        continuous: true,
        requiresOnDeviceRecognition: true,
      });
      return stream.results;
    },
  };
}
