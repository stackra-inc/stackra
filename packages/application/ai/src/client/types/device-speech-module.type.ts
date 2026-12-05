/**
 * Stackra file contract:
 * Purpose: `DeviceSpeechModule`, the part of a phone speech recogniser module the device dictation adapter uses: the
 *          on-device check, the locales installed for on-device recognition, `start` with `requiresOnDeviceRecognition`, `stop`, `abort` and the `result`, `error` and
 *          `end` events (the shape the common Expo speech modules share).
 * Boundary: a structural type only. The catalogue has no speech recognition module yet and ADR 0478 allows no
 *           hand-written native code, so the app passes the module it installs; `./client` imports none. The app owns
 *           the pinning duty: it pins a module version whose `requiresOnDeviceRecognition` is a hard requirement (not
 *           a preference such as Android's `EXTRA_PREFER_OFFLINE`) on every OS version it supports, and whose
 *           `installedLocales` reports only locales recognised on the device; the adapter cannot prove either.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 25: `expo-speech-recognition`); ADR 0478 (decisions 2 and 9); STA-3328.
 */

/** A phone speech recogniser, as the adapter uses it. */
export interface DeviceSpeechModule {
  /** True when this device can recognise speech without sending audio off it. */
  readonly supportsOnDeviceRecognition: () => boolean;
  /** The locales the recogniser knows, and those installed for on-device recognition. */
  readonly getSupportedLocales: () => Promise<{ readonly installedLocales: readonly string[] }>;
  /** Starts listening with these options. */
  readonly start: (options: {
    readonly lang: string;
    readonly interimResults: boolean;
    readonly continuous: boolean;
    readonly requiresOnDeviceRecognition: true;
  }) => void;
  /** Stops and delivers the last result. */
  readonly stop: () => void;
  /** Stops at once, dropping the rest. */
  readonly abort: () => void;
  /** Hears an event; returns a subscription to remove. */
  readonly addListener: (
    name: "result" | "error" | "end",
    listener: (event: never) => void,
  ) => { readonly remove: () => void };
}
