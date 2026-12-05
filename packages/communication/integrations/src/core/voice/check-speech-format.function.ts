/**
 * Stackra file contract:
 * Purpose: `checkSpeechFormat(format)`, whether an audio format is on the server's allow-list (`SPEECH_FORMATS`):
 *          16-bit linear PCM at 16 kHz mono, or G.711 mu-law or A-law at 8 kHz mono.
 * Boundary: pure; `SpeechService` and the drivers' clip cap run it first. The duration a stream is metered or capped
 *           at is its byte count read in the declared format; with one rate and one channel per encoding the caller
 *           cannot declare a format that shrinks it (a declared 48 kHz stereo stream, or any stereo one, is refused).
 * Runtime: isomorphic
 * Governing contract: ADR 0376 (the `AudioFormat` of the speech port); ADR 0538 (decision 26; phase 3 amendment,
 *                     final check F-L3).
 */
import type { AudioFormat } from "#contracts/voice/audio-format.type";
import { SPEECH_FORMATS } from "#core/voice/speech-formats.constant";

/**
 * Throws unless the format is on the server's allow-list.
 *
 * @param format - the declared audio format.
 * @throws Error `format_not_offered` for any other encoding, rate or channel count.
 * @example
 * checkSpeechFormat({ encoding: "linear16", sampleRate: 48000, channels: 2 }); // throws
 */
export function checkSpeechFormat(format: AudioFormat): void {
  const offered = SPEECH_FORMATS.some(
    (allowed) =>
      allowed.encoding === format.encoding &&
      allowed.sampleRate === format.sampleRate &&
      allowed.channels === format.channels,
  );
  if (!offered) throw new Error("format_not_offered");
}
