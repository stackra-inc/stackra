/**
 * Stackra file contract:
 * Purpose: `meterRoomMessage(caps, meter, data, now)`, the size and rate check of one room message (ADR 0346 decision
 *          6): it measures the payload as UTF-8 JSON, opens a new one-second window when the last one has passed,
 *          counts the message, and answers the member's next meter with whether the message stayed within
 *          `maxMessageBytes` and `maxMessagesPerSecond`.
 * Boundary: pure; reads no clock (the caller passes `now`) and keeps no state, so the engine's `RealtimeRooms` and the
 *           Workers `RealtimeRoomObject` apply the one rule. A message over a cap still counts in the window; the
 *           caller drops the member with `room_limit_reached`.
 * Runtime: isomorphic
 * Governing contract: ADR 0346 (decision 6); ADR 0542 (decision 4).
 */
import type { RoomMeter } from "#core/types/room-meter.type";

/** The caps this check applies (`realtime.rooms`). */
interface MessageCaps {
  /** The largest payload, in bytes of its JSON text. */
  readonly maxMessageBytes: number;

  /** Messages one member may send per second. */
  readonly maxMessagesPerSecond: number;
}

/** Encodes payload text to count its bytes; one encoder serves every call. */
const ENCODER = new TextEncoder();

/**
 * The member's meter after `data`, and whether `data` stayed within the caps.
 *
 * @param data - the message payload; `undefined` is measured as `null`.
 * @param now - epoch milliseconds.
 * @example
 * const { meter, withinCaps } = meterRoomMessage(config.rooms, entry, message.data, Date.now());
 */
export function meterRoomMessage(
  caps: MessageCaps,
  meter: RoomMeter,
  data: unknown,
  now: number,
): { readonly meter: RoomMeter; readonly withinCaps: boolean } {
  const size = ENCODER.encode(JSON.stringify(data ?? null)).length;
  const fresh = now - meter.windowStart >= 1000;
  const next: RoomMeter = {
    windowStart: fresh ? now : meter.windowStart,
    sent: (fresh ? 0 : meter.sent) + 1,
  };
  return {
    meter: next,
    withinCaps: size <= caps.maxMessageBytes && next.sent <= caps.maxMessagesPerSecond,
  };
}
