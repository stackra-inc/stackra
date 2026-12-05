/**
 * Stackra file contract:
 * Purpose: `SPEECH_FORMATS`, the server's allow-list of the audio formats speech takes, one per encoding: 16-bit linear
 *          PCM at 16 kHz mono (lanes, kiosks, the assistant's microphone, the bake-off clips) and G.711 mu-law or A-law
 *          at 8 kHz mono (phone lines over RTP).
 * Boundary: internal to the voice folder (`checkSpeechFormat` reads it). The server measures a stream by its bytes,
 *           with no audio decoder, so a declared format may not name its own duration: one rate and one channel per
 *           encoding means a stream's bytes give its seconds (`audioSeconds`) with nothing the caller can inflate.
 *           Stereo, other rates and other channel counts are refused. Audio sent under the wrong encoding is decoded by
 *           the provider as the declared one, so it yields noise, never free speech.
 * Runtime: isomorphic
 * Governing contract: ADR 0376 (the `AudioFormat` of the speech port); ADR 0538 (decision 26; phase 3 amendment, final
 *                     check F-L3).
 */
import { AudioEncoding } from "#contracts/voice/audio-encoding.enum";
import type { AudioFormat } from "#contracts/voice/audio-format.type";

/** The one format each encoding is taken in. */
export const SPEECH_FORMATS: readonly AudioFormat[] = [
  { encoding: AudioEncoding.Linear16, sampleRate: 16_000, channels: 1 },
  { encoding: AudioEncoding.Mulaw, sampleRate: 8000, channels: 1 },
  { encoding: AudioEncoding.Alaw, sampleRate: 8000, channels: 1 },
];
