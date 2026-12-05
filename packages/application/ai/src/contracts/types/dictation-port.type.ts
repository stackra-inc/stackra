/**
 * Stackra file contract:
 * Purpose: `DictationPort`, the client's speech-to-text: whether it runs on the device, and `start`, which yields the
 *          transcript as the person speaks (`final` once a phrase settles) until the signal aborts.
 * Boundary: a type only (a port the host fills: Web Speech with local processing, `expo-speech-recognition`, phase 3).
 *           No provider is named here and no audio leaves this port; cloud speech stays behind the server's `Speech`
 *           port (ADR 0538 decisions 25 and 26). For a minor, only an adapter with `onDevice: true` may load
 *           (decision 27).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 25 to 27).
 */

/** On-device or host dictation. */
export interface DictationPort {
  /** True when recognition runs on the device and no audio leaves it. */
  readonly onDevice: boolean;

  /** Yields the transcript while the person speaks, until `signal` aborts. */
  readonly start: (options: {
    readonly locale: string;
    readonly signal: AbortSignal;
  }) => AsyncIterable<{ readonly text: string; readonly final: boolean }>;
}
