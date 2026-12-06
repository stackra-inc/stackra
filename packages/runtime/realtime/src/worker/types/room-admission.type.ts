/**
 * Stackra file contract:
 * Purpose: `RoomAdmission`, what `routeRealtimeUpgrade` hands the room object with a WebSocket upgrade: the verified
 *          token claims, the room it joins and the `realtime.rooms` caps the object enforces.
 * Boundary: a type only; travels as percent-encoded JSON in an internal header from the router to the object, which
 *           only the Worker's own binding reaches (the router overwrites any client copy of the header). The token key
 *           never travels.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0346 (decision 6).
 */
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import type { RoomCaps } from "#worker/types/room-caps.type";

/** One verified connect. */
export interface RoomAdmission {
  /** The opened, unexpired token's claims; the object redeems `claims.id` once. */
  readonly claims: RealtimeTokenClaims;

  /** The object's name: `tenant.<id>`, `principal.<id>` or `room:<scope>:<document>`. */
  readonly room: string;

  /** The caps to enforce for a room member. */
  readonly caps: RoomCaps;
}
