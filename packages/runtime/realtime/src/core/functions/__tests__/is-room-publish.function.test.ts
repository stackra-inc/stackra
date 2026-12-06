/**
 * Stackra file contract:
 * Purpose: unit tests of `isRoomPublish`: the three member kinds with a `data` field pass; a server frame kind, a
 *          missing `data`, a non-object and `null` do not.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0346 (decisions 4 and 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { isRoomPublish } from "#core/functions/is-room-publish.function";

describe("isRoomPublish", () => {
  it("accepts the member kinds with data", () => {
    for (const t of ["presence", "awareness", "update"])
      expect(isRoomPublish({ t, data: null })).toBe(true);
  });

  it("refuses anything else", () => {
    for (const value of [
      { t: "welcome", data: 1 },
      { t: "left", data: 1 },
      { t: "presence" },
      "presence",
      null,
      42,
    ])
      expect(isRoomPublish(value)).toBe(false);
  });
});
