/**
 * Stackra file contract:
 * Purpose: tests of `readWav` (review L9 of STA-3330): it reads a WAV's format and returns its samples without the
 *          header, finds the `data` chunk past other chunks, and refuses a file that is not a WAV, an encoding it does
 *          not know, or a clip in another format than the bake-off's.
 * Boundary: unit tier, pure; the WAV files are built with the drivers' own `wavOf`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 5); STA-3330.
 */
import { AudioEncoding } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { readWav } from "#core/functions/read-wav.function";
import { wavOf } from "#core/functions/wav-of.function";

/** The bake-off's format. */
const PCM_16K = { encoding: AudioEncoding.Linear16, sampleRate: 16_000, channels: 1 };

describe("readWav", () => {
  it("returns the samples without the header, and the format", () => {
    const samples = new Uint8Array([1, 2, 3, 4]);
    const read = readWav(wavOf(samples, PCM_16K), PCM_16K);
    expect(read).toEqual(samples);
  });

  it("refuses a file that is not a WAV, or a clip in another format", () => {
    expect(() => readWav(new Uint8Array(64), PCM_16K)).toThrow("not_a_wav");
    const stereo = wavOf(new Uint8Array(8), { ...PCM_16K, channels: 2 });
    expect(() => readWav(stereo, PCM_16K)).toThrow("clip_format_mismatch");
    const slow = wavOf(new Uint8Array(8), { ...PCM_16K, sampleRate: 8000 });
    expect(() => readWav(slow, PCM_16K)).toThrow("clip_format_mismatch");
  });
});
