/**
 * Stackra file contract:
 * Purpose: `assistantPartTypeOf(chunkType)`, the `AssistantPartType` a UI message stream chunk builds, `"frame"` for a
 *          framing chunk (`start`, `abort`, `message-metadata`), or `undefined` for a chunk the kit does not accept.
 * Boundary: pure; reads only `ASSISTANT_CHUNK_FAMILIES` and `ASSISTANT_FRAME_CHUNKS`. The envelope schema refuses a
 *           chunk this returns `undefined` for; the client uses it to route each chunk without a second table.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10).
 */
import { ASSISTANT_CHUNK_FAMILIES } from "#contracts/wire/assistant-chunk-families.constant";
import { ASSISTANT_FRAME_CHUNKS } from "#contracts/wire/assistant-frame-chunks.constant";
import type { AssistantPartType } from "#contracts/wire/assistant-part-type.enum";

/** The framing chunk types as a set, for a constant-time check. */
const FRAMES: ReadonlySet<string> = new Set(ASSISTANT_FRAME_CHUNKS);

/**
 * The part type `chunkType` builds.
 *
 * @example
 * assistantPartTypeOf("text-delta"); // "text"
 * assistantPartTypeOf("start"); // "frame"
 * assistantPartTypeOf("data-tamo-table"); // undefined: refused on the wire
 */
export function assistantPartTypeOf(chunkType: string): AssistantPartType | "frame" | undefined {
  if (Object.hasOwn(ASSISTANT_CHUNK_FAMILIES, chunkType))
    return ASSISTANT_CHUNK_FAMILIES[chunkType as keyof typeof ASSISTANT_CHUNK_FAMILIES];
  return FRAMES.has(chunkType) ? "frame" : undefined;
}
