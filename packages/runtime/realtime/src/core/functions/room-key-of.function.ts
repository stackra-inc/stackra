/**
 * Stackra file contract:
 * Purpose: `roomKeyOf(session, document)`, the key of a document's collaboration room: `<scope>:<document>`, with
 *          `platform` for a session without a tenant.
 * Boundary: pure. The tenant comes from the verified session the server put in the grant, never from the client, so a
 *           room never spans tenants on either target: the engine's `RealtimeRooms` keys its map by it and the Workers
 *           target names the room's Durable Object by it.
 * Runtime: isomorphic
 * Governing contract: ADR 0346 (decision 1); ADR 0542 (decision 4).
 */
import type { RealtimeSession } from "#contracts/types/realtime-session.type";

/**
 * The room key of `document` for `session`.
 *
 * @example
 * roomKeyOf({ principalId: "usr_1", scopeId: "ten_1", permissions: [] }, "pag_1"); // "ten_1:pag_1"
 */
export function roomKeyOf(session: Pick<RealtimeSession, "scopeId">, document: string): string {
  return `${session.scopeId ?? "platform"}:${document}`;
}
