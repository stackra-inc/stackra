/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_FRAME_CHUNKS`, the AI SDK 7 UI message stream chunks the kit accepts that build no part: `start`
 *          (opens a message), `abort` (cuts it) and `message-metadata` (annotates it).
 * Boundary: data only, frozen. With `ASSISTANT_CHUNK_FAMILIES` it is the whole list of accepted chunk types; the
 *           contract test pins both against `UIMessageChunk["type"]`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10).
 */

/** The framing chunks: they open, cut or annotate a message and build no part. */
export const ASSISTANT_FRAME_CHUNKS = Object.freeze([
  "start",
  "abort",
  "message-metadata",
] as const);
