/**
 * Stackra file contract:
 * Purpose: `wavOf(samples, format)`, raw audio wrapped in a WAV header (RIFF, `fmt `, `data`): 16-bit linear PCM, or
 *          8-bit A-law or mu-law, at the stream's sample rate and channels, for a provider that wants a file.
 * Boundary: pure and in memory; the samples are copied once behind the 44-byte header and never kept.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26); ADR 0376 (the `AudioFormat` of the speech port); STA-3329.
 */
import { AudioEncoding } from "@stackra/integrations/contracts";
import type { AudioFormat } from "@stackra/integrations/contracts";

/** The WAV format code and bits per sample of each encoding. */
const WAV_FORMATS: Readonly<Record<string, { readonly code: number; readonly bits: number }>> =
  Object.freeze({
    [AudioEncoding.Linear16]: { code: 1, bits: 16 },
    [AudioEncoding.Alaw]: { code: 6, bits: 8 },
    [AudioEncoding.Mulaw]: { code: 7, bits: 8 },
  });

/** The header's length in bytes. */
const HEADER = 44;

/**
 * The samples as a WAV file.
 *
 * @param samples - the raw audio.
 * @param format - its encoding, sample rate and channels.
 * @returns the WAV file's bytes.
 * @example
 * wavOf(pcm, { encoding: "linear16", sampleRate: 16000, channels: 1 }); // starts with "RIFF"
 */
export function wavOf(samples: Uint8Array, format: AudioFormat): Uint8Array {
  const wav = WAV_FORMATS[format.encoding] ?? { code: 1, bits: 16 };
  const bytesPerFrame = (wav.bits / 8) * format.channels;
  const file = new Uint8Array(HEADER + samples.length);
  const view = new DataView(file.buffer);
  const ascii = (at: number, text: string) => {
    for (const [index, char] of [...text].entries())
      view.setUint8(at + index, char.codePointAt(0) ?? 0);
  };
  ascii(0, "RIFF");
  view.setUint32(4, HEADER - 8 + samples.length, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, wav.code, true);
  view.setUint16(22, format.channels, true);
  view.setUint32(24, format.sampleRate, true);
  view.setUint32(28, format.sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, wav.bits, true);
  ascii(36, "data");
  view.setUint32(40, samples.length, true);
  file.set(samples, HEADER);
  return file;
}
