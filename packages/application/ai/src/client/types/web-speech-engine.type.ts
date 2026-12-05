/**
 * Stackra file contract:
 * Purpose: `WebSpeechEngine`, the part of the browser's Web Speech `SpeechRecognition` class the web dictation adapter
 *          uses: the on-device check (`available` with `processLocally`), the options and the events.
 * Boundary: a structural type only, so `./client` names no DOM type: the host passes `globalThis.SpeechRecognition`
 *           (or the prefixed one), and a test passes a fake.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 25: Web Speech with local processing); ADR 0305 (rules 10 and 12); STA-3328.
 */

/** The Web Speech recogniser class, as the adapter uses it. */
export interface WebSpeechEngine {
  /** Whether recognition of the language runs on this device (`"available"`), or needs a download or the cloud. */
  readonly available?: (options: {
    readonly langs: readonly string[];
    readonly processLocally: boolean;
  }) => Promise<string>;
  /** The recogniser's prototype: a browser that supports local processing defines `processLocally` on it. */
  readonly prototype: object;
  /** Builds one recognition session. */
  new (): {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    processLocally: boolean;
    readonly addEventListener: (
      type: "result" | "error" | "end",
      listener: (event: never) => void,
    ) => void;
    readonly start: () => void;
    readonly abort: () => void;
  };
}
