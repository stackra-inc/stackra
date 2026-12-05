/**
 * Stackra file contract:
 * Purpose: `VoiceTranscriber`, what a `VoiceInput` in transcript mode listens through: a source that yields the words
 *          heard, interim and final, until its signal aborts, and says whether it recognises on the device.
 * Boundary: a structural type only, so the design system stays domain-free: `@stackra/ai`'s `DictationPort` has the
 *           same shape and is passed as it is. The input never sees audio in this mode, only words.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0504 (decision 3: the design system imports no kit); ADR 0538
 *                     (decision 25: `VoiceInput` gains a transcript mode); STA-3328.
 */

/** A source of transcribed words. */
export interface VoiceTranscriber {
  /** True when recognition runs on the device and no audio leaves it. */
  readonly onDevice: boolean;
  /** Yields the words while the person speaks, until `signal` aborts. */
  readonly start: (options: {
    readonly locale: string;
    readonly signal: AbortSignal;
  }) => AsyncIterable<{ readonly text: string; readonly final: boolean }>;
}
