/**
 * Stackra file contract:
 * Purpose: `collectAudio(audio)`, an audio stream joined into one buffer, for a provider that takes a whole clip in
 *          one request.
 * Boundary: in memory only, for the length of the request; nothing is written or logged, and the buffer is dropped
 *           with the call.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26: no audio kept); STA-3329.
 */

/**
 * The stream's bytes, joined.
 *
 * @param audio - the raw audio chunks.
 * @returns one buffer.
 * @example
 * const clip = await collectAudio(device.capture(format));
 */
export async function collectAudio(audio: AsyncIterable<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of audio) {
    chunks.push(chunk);
    length += chunk.length;
  }
  const joined = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    joined.set(chunk, at);
    at += chunk.length;
  }
  return joined;
}
