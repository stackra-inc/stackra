/**
 * Stackra file contract:
 * Purpose: `ChannelAttachment`, what `RealtimeRoomObject` keeps with a refresh channel subscriber's socket across
 *          hibernation: its peer id (its session sits in storage under it), its principal and its expiry.
 * Boundary: a type only; plain JSON well under the 2,048-byte attachment limit. `left` marks a socket the object
 *           already removed.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0225 (decision 1).
 */

/** A channel subscriber's attachment. */
export interface ChannelAttachment {
  /** Marks a channel subscriber, as against a room member. */
  readonly kind: "channel";
  /** The connection's id; its session is stored under `session:<peerId>`. */
  readonly peerId: string;
  /** The session's principal, for the presence check of a principal broadcast. */
  readonly principalId: string;
  /** Epoch milliseconds when the token, and so the connection, ends. */
  readonly expiresAt: number;
  /** Set once the object removed the socket. */
  readonly left?: true;
}
