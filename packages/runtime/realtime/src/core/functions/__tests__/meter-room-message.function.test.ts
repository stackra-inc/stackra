/**
 * Stackra file contract:
 * Purpose: unit tests of `meterRoomMessage`: a message within the caps passes and counts, the window resets after one
 *          second, the per-second cap and the byte cap (UTF-8 JSON of the payload, `undefined` as `null`) refuse, and
 *          a refused message still counts.
 * Boundary: test only; pure function, fixed instants.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0346 (decision 6); ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { meterRoomMessage } from "#core/functions/meter-room-message.function";

const CAPS = { maxMessageBytes: 8, maxMessagesPerSecond: 2 };

describe("meterRoomMessage", () => {
  it("passes and counts a message within the caps", () => {
    expect(meterRoomMessage(CAPS, { windowStart: 1000, sent: 0 }, "ab", 1500)).toEqual({
      meter: { windowStart: 1000, sent: 1 },
      withinCaps: true,
    });
  });

  it("opens a new window once a second has passed", () => {
    expect(meterRoomMessage(CAPS, { windowStart: 1000, sent: 2 }, 1, 2000)).toEqual({
      meter: { windowStart: 2000, sent: 1 },
      withinCaps: true,
    });
  });

  it("refuses the message over the per-second cap, and still counts it", () => {
    expect(meterRoomMessage(CAPS, { windowStart: 1000, sent: 2 }, 1, 1999)).toEqual({
      meter: { windowStart: 1000, sent: 3 },
      withinCaps: false,
    });
  });

  it("measures the payload as UTF-8 JSON", () => {
    // "ééé" is 6 bytes plus 2 quotes: 8, within; one more é is 10.
    expect(meterRoomMessage(CAPS, { windowStart: 0, sent: 0 }, "ééé", 10).withinCaps).toBe(true);
    expect(meterRoomMessage(CAPS, { windowStart: 0, sent: 0 }, "éééé", 10).withinCaps).toBe(false);
    expect(
      meterRoomMessage({ ...CAPS, maxMessageBytes: 4 }, { windowStart: 0, sent: 0 }, undefined, 10),
    ).toEqual({ meter: { windowStart: 0, sent: 1 }, withinCaps: true });
  });
});
