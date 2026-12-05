/**
 * Stackra file contract:
 * Purpose: `readWav(file, expected)`, a WAV clip's samples without its header, after checking that its format (the
 *          encoding, sample rate and channels in the `fmt ` chunk) is the one the bake-off runs at.
 * Boundary: pure; it walks the RIFF chunks to `data`, so other chunks before it (`LIST`) are skipped. A file that is
 *           not a WAV throws `not_a_wav`; a clip at another rate, channel count or encoding throws
 *           `clip_format_mismatch`, so it is never scored as noise.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the default comes from our own numbers); STA-3330 (review L9).
 */
import { AudioEncoding } from "@stackra/integrations/contracts";
import type { AudioFormat } from "@stackra/integrations/contracts";

/** The encoding of each WAV format code. */
const ENCODINGS: Readonly<Record<number, string>> = Object.freeze({
  1: AudioEncoding.Linear16,
  6: AudioEncoding.Alaw,
  7: AudioEncoding.Mulaw,
});

/** ASCII at a byte offset. */
const ascii = (bytes: Uint8Array, at: number): string =>
  String.fromCodePoint(...bytes.subarray(at, at + 4));

/**
 * The clip's samples.
 *
 * @param file - the WAV file's bytes.
 * @param expected - the format the run expects.
 * @returns the samples, header removed.
 * @throws Error `not_a_wav` or `clip_format_mismatch`.
 * @example
 * const samples = readWav(await readFile(path), { encoding: "linear16", sampleRate: 16000, channels: 1 });
 */
export function readWav(file: Uint8Array, expected: AudioFormat): Uint8Array {
  if (file.length < 12 || ascii(file, 0) !== "RIFF" || ascii(file, 8) !== "WAVE")
    throw new Error("not_a_wav");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let format: AudioFormat | undefined;
  for (let at = 12; at + 8 <= file.length;) {
    const id = ascii(file, at);
    const size = view.getUint32(at + 4, true);
    if (id === "fmt " && size >= 16) {
      const encoding = ENCODINGS[view.getUint16(at + 8, true)];
      if (encoding === undefined) throw new Error("clip_format_mismatch");
      format = {
        encoding: encoding as AudioFormat["encoding"],
        channels: view.getUint16(at + 10, true),
        sampleRate: view.getUint32(at + 12, true),
      };
    }
    if (id === "data") {
      if (
        format === undefined ||
        format.encoding !== expected.encoding ||
        format.sampleRate !== expected.sampleRate ||
        format.channels !== expected.channels
      )
        throw new Error("clip_format_mismatch");
      return file.subarray(at + 8, at + 8 + size);
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("not_a_wav");
}
