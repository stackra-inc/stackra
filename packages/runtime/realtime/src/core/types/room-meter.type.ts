/**
 * Stackra file contract:
 * Purpose: `RoomMeter`, one room member's message counter for the per-second rate cap: when its current one-second
 *          window opened and how many messages it sent in it.
 * Boundary: a type only; plain numbers, so the Workers room object can keep it in a socket attachment that survives
 *           hibernation, and `RealtimeRooms` keeps it on its in-process entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0346 (decision 6); ADR 0542 (decision 4).
 */

/** A member's rate window. */
export interface RoomMeter {
  /** Epoch milliseconds when the current one-second window opened. */
  readonly windowStart: number;

  /** Messages sent in that window, this one included once metered. */
  readonly sent: number;
}
