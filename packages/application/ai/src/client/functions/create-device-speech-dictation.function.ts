/**
 * Stackra file contract:
 * Purpose: `createDeviceSpeechDictation(module)`, the phone's dictation adapter: the iOS or Android recogniser asked
 *          for on-device recognition only, yielding the interim and final words until the signal aborts or the
 *          recogniser ends.
 * Boundary: on the device only: it returns `undefined` when there is no module or the device cannot recognise
 *           locally, and always starts with `requiresOnDeviceRecognition: true`, so no audio leaves the phone. No audio
 *           is kept or logged; only the words are yielded. Each session removes its listeners when it ends.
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
 * @returns the adapter, marked `onDevice: true`.
 * @example
 * const dictation = createDeviceSpeechDictation(ExpoSpeechRecognitionModule);
 */
export function createDeviceSpeechDictation(
  module: DeviceSpeechModule | undefined,
): DictationPort | undefined {
  if (module === undefined || !module.supportsOnDeviceRecognition()) return undefined;
  return {
    onDevice: true,
    start: ({ locale, signal }) => {
      const stream = resultStream<{ text: string; final: boolean }>();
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
        lang: locale,
        interimResults: true,
        continuous: true,
        requiresOnDeviceRecognition: true,
      });
      return stream.results;
    },
  };
}
