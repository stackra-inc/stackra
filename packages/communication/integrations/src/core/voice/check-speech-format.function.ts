/**
 * Stackra file contract:
 * Purpose: `checkSpeechFormat(format)`, whether an audio format is one speech takes: 16-bit linear PCM, A-law or mu-law,
 *          mono or stereo, at 8, 16, 22.05, 24, 44.1 or 48 kHz.
 * Boundary: pure; `SpeechService` and the drivers' clip cap run it first, so a declared format cannot inflate the
 *           duration a byte count is metered or capped as (a declared 192 kHz, 8-channel stream is refused).
 * Runtime: isomorphic
 * Governing contract: ADR 0376 (the `AudioFormat` of the speech port); ADR 0538 (decision 26).
 */
import type { AudioFormat } from "#contracts/voice/audio-format.type";

/** The sample rates speech takes. */
const RATES: ReadonlySet<number> = new Set([8000, 16_000, 22_050, 24_000, 44_100, 48_000]);

/**
 * Throws unless the format is one speech takes.
 *
 * @param format - the declared audio format.
 * @throws Error `format_not_offered` for any other rate or channel count.
 * @example
 * checkSpeechFormat({ encoding: "linear16", sampleRate: 192000, channels: 8 }); // throws
 */
export function checkSpeechFormat(format: AudioFormat): void {
  if (!RATES.has(format.sampleRate) || (format.channels !== 1 && format.channels !== 2))
    throw new Error("format_not_offered");
}
