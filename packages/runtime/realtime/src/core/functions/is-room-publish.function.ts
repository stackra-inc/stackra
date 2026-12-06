/**
 * Stackra file contract:
 * Purpose: `isRoomPublish(value)`, whether a decoded room message from a member is well formed: an object whose `t`
 *          is `presence`, `awareness` or `update` and which carries a `data` field.
 * Boundary: pure. Anything else a member sends is ignored, never answered, by the engine's `RealtimeRooms` and by the
 *           Workers `RealtimeRoomObject` alike. The payload is not read: the server relays it as it came.
 * Runtime: isomorphic
 * Governing contract: ADR 0346 (decisions 4 and 5); ADR 0542 (decision 4).
 */
import type { RoomPublish } from "#contracts/types/room-publish.type";

/** The kinds a member may publish. */
const KINDS: ReadonlySet<string> = new Set(["presence", "awareness", "update"]);

/**
 * Whether `value` is a member message the room relays.
 *
 * @example
 * isRoomPublish({ t: "presence", data: { name: "Ada" } }); // true
 * isRoomPublish({ t: "welcome" }); // false
 */
export function isRoomPublish(value: unknown): value is RoomPublish {
  return (
    typeof value === "object" &&
    value !== null &&
    KINDS.has((value as { t?: unknown }).t as string) &&
    "data" in value
  );
}
