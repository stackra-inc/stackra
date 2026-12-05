/**
 * Stackra file contract:
 * Purpose: `clipBytesOf(format)`, the byte cap of one clip in a stream's format: `VOICE_CLIP_LIMITS.maxSeconds` of
 *          audio at its sample rate, channels and sample width.
 * Boundary: pure; the inverse of `@stackra/integrations`' `audioSeconds`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26); ADR 0376 (the `AudioFormat` of the speech port); STA-3329.
 */
import { audioSeconds } from "@stackra/integrations";
import type { AudioFormat } from "@stackra/integrations/contracts";

import { VOICE_CLIP_LIMITS } from "#core/constants/voice-clip-limits.constant";

/**
 * The most bytes a clip may hold.
 *
 * @param format - the stream's audio format.
 * @returns the byte cap.
 * @example
 * clipBytesOf({ encoding: "linear16", sampleRate: 16000, channels: 1 }); // 3840000
 */
export function clipBytesOf(format: AudioFormat): number {
  return Math.floor(VOICE_CLIP_LIMITS.maxSeconds / audioSeconds(1, format));
}
