/**
 * Stackra file contract:
 * Purpose: `MemberAttachment`, what `RealtimeRoomObject` keeps with a document room member's socket across
 *          hibernation: its stamped identity, publish key, edit right, expiry, last activity, rate window and caps.
 * Boundary: a type only; plain JSON well under the 2,048-byte attachment limit. `left` marks a socket the object
 *           already removed, so a later close event does not announce it twice.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0346 (decisions 4 to 6).
 */
import type { RoomPeerRef } from "#contracts/types/room-peer-ref.type";

/** A room member's attachment. */
export interface MemberAttachment {
  /** Marks a room member, as against a channel subscriber. */
  readonly kind: "room";
  /** The identity the room sees, minted by the server. */
  readonly self: RoomPeerRef;
  /** The membership's publish key, sent once in its `welcome`. */
  readonly key: string;
  /** Whether the member may publish `update` messages. */
  readonly mayEdit: boolean;
  /** Epoch milliseconds when the token, and so the membership, ends. */
  readonly expiresAt: number;
  /** Epoch milliseconds of the member's last relayed message (or its join). */
  readonly lastSeen: number;
  /** The rate window's start (epoch milliseconds). */
  readonly windowStart: number;
  /** Messages sent in the rate window. */
  readonly sent: number;
  /** Milliseconds of silence before the member is closed. */
  readonly idleMs: number;
  /** The payload size cap, in bytes. */
  readonly maxMessageBytes: number;
  /** The per-second message cap. */
  readonly maxMessagesPerSecond: number;
  /** Set once the object removed the socket. */
  readonly left?: true;
}
