/**
 * Stackra file contract:
 * Purpose: `RoomCaps`, the `realtime.rooms` caps a `RoomAdmission` carries to the room object: members per room,
 *          message bytes, messages per second and idle seconds.
 * Boundary: a type only; the object holds no container, so the caps travel with each admission and are kept with the
 *           socket (ADR 0346 decision 6).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0346 (decision 6).
 */

/** The room caps of one admission. */
export interface RoomCaps {
  /** Members per room. */
  readonly maxMembers: number;

  /** The largest message payload, in bytes. */
  readonly maxMessageBytes: number;

  /** Messages one member may send per second. */
  readonly maxMessagesPerSecond: number;

  /** Seconds a member may stay silent before it is closed. */
  readonly idleCloseSeconds: number;
}
