/**
 * Stackra file contract:
 * Purpose: `RoomBroadcastAnswer`, what `RealtimeRoomObject` answers a broadcast posted to it: how many sockets it
 *          reached, whether the named principal still has a subscriber in it, and, for a principal's object, the
 *          tenant objects where that principal registered subscribers.
 * Boundary: a type only; JSON between `DurableObjectRealtimeDriver` and the object.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** One object's answer to a broadcast. */
export interface RoomBroadcastAnswer {
  /** Sockets that received the message. */
  readonly reached: number;

  /** Whether the broadcast's principal has an open subscriber here (false when none was named). */
  readonly present: boolean;

  /** The tenant objects registered with a principal's object; empty elsewhere. */
  readonly rooms: readonly string[];
}
