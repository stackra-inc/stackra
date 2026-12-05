/**
 * Stackra file contract:
 * Purpose: `collectAudio(audio, maxBytes)`, an audio stream joined into one buffer for a provider that takes a whole
 *          clip in one request, refused once it passes `maxBytes`.
 * Boundary: in memory only, for the length of the request; nothing is written or logged, and the buffer is dropped
 *           with the call. Past the cap it throws `clip_too_long` at once and stops reading, so a stream that never
 *           ends cannot grow the server's memory.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26: no audio kept); STA-3329.
 */

/**
 * The stream's bytes, joined.
 *
 * @param audio - the raw audio chunks.
 * @param maxBytes - the most bytes held.
 * @returns one buffer.
 * @throws Error `clip_too_long` past `maxBytes`.
 * @example
 * const clip = await collectAudio(device.capture(format), 3_840_000);
 */
export async function collectAudio(
  audio: AsyncIterable<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of audio) {
    length += chunk.length;
    if (length > maxBytes) throw new Error("clip_too_long");
    chunks.push(chunk);
  }
  const joined = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    joined.set(chunk, at);
    at += chunk.length;
  }
  return joined;
}
