/**
 * Stackra file contract:
 * Purpose: `memberRoomOf(session, document)`, the Durable Object of a document's collaboration room:
 *          `room:<scope>:<document>`, keyed like `RealtimeRooms` (`roomKeyOf`).
 * Boundary: pure; the tenant comes from the verified session, so a room never spans tenants. The `room:` prefix never
 *           collides with an audience object's name.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0346 (decision 1).
 */
import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import { roomKeyOf } from "#core/functions/room-key-of.function";

/**
 * The object of the document room `document` for `session`.
 *
 * @example
 * memberRoomOf({ scopeId: "ten_1" }, "pag_1"); // "room:ten_1:pag_1"
 */
export function memberRoomOf(session: Pick<RealtimeSession, "scopeId">, document: string): string {
  return `room:${roomKeyOf(session, document)}`;
}
