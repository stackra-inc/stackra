/**
 * Stackra file contract:
 * Purpose: `roomPost(path, body)`, an internal JSON POST to a `RealtimeRoomObject` (a broadcast, a register or an
 *          unregister), on the internal origin of `ROOM_OBJECT_PROTOCOL`.
 * Boundary: pure: builds the request only; the caller sends it to a stub. The origin resolves only through the
 *           Worker's binding.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */
import { ROOM_OBJECT_PROTOCOL } from "#worker/constants/room-object-protocol.constant";

/**
 * A JSON POST of `body` to `path` of a room object.
 *
 * @example
 * await stub.fetch(roomPost(ROOM_OBJECT_PROTOCOL.register, { room: "tenant.ten_1" }));
 */
export function roomPost(path: string, body: unknown): Request {
  return new Request(`${ROOM_OBJECT_PROTOCOL.origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
