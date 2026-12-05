/**
 * Stackra file contract:
 * Purpose: `assistantPartTypeOf(chunkType)`, the `AssistantPartType` a UI message stream chunk builds, `"frame"` for a
 *          framing chunk (`start`, `abort`, `message-metadata`), `"legacy"` for an old `data-tamo-<kind>` part (read for
 *          one minor, ADR 0538 decision 22), or `undefined` for a chunk the kit does not accept.
 * Boundary: pure; reads only `ASSISTANT_CHUNK_FAMILIES` and `ASSISTANT_FRAME_CHUNKS`. The envelope schema refuses a
 *           chunk this returns `undefined` for; the client uses it to route each chunk without a second table.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10).
 */
import { ASSISTANT_CHUNK_FAMILIES } from "#contracts/wire/assistant-chunk-families.constant";
import { ASSISTANT_FRAME_CHUNKS } from "#contracts/wire/assistant-frame-chunks.constant";
import { Enum } from "@stackra/contracts";

import { TamoPartKind } from "#contracts/enums/tamo-part-kind.enum";
import type { AssistantPartType } from "#contracts/wire/assistant-part-type.enum";

/** The old Tamo data part types, read for one minor. */
const LEGACY: ReadonlySet<string> = new Set(
  Enum.values(TamoPartKind).map((kind) => `data-tamo-${kind}`),
);

/** The framing chunk types as a set, for a constant-time check. */
const FRAMES: ReadonlySet<string> = new Set(ASSISTANT_FRAME_CHUNKS);

/**
 * The part type `chunkType` builds.
 *
 * @example
 * assistantPartTypeOf("text-delta"); // "text"
 * assistantPartTypeOf("start"); // "frame"
 * assistantPartTypeOf("data-tamo-table"); // "legacy": read for one minor
 * assistantPartTypeOf("data-orders"); // undefined: refused on the wire
 */
export function assistantPartTypeOf(
  chunkType: string,
): AssistantPartType | "frame" | "legacy" | undefined {
  if (Object.hasOwn(ASSISTANT_CHUNK_FAMILIES, chunkType))
    return ASSISTANT_CHUNK_FAMILIES[chunkType as keyof typeof ASSISTANT_CHUNK_FAMILIES];
  if (LEGACY.has(chunkType)) return "legacy";
  return FRAMES.has(chunkType) ? "frame" : undefined;
}
