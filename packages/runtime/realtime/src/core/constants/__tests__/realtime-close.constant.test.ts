/**
 * Stackra file contract:
 * Purpose: pins `REALTIME_CLOSE`: the close codes and reasons clients depend on, the same on the engine and Workers.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0225 (decision 1); ADR 0346 (decision 6).
 */
import { describe, expect, it } from "@stackra/testing";

import { REALTIME_CLOSE } from "#core/constants/realtime-close.constant";

describe("REALTIME_CLOSE", () => {
  it("keeps the codes clients handle", () => {
    expect(REALTIME_CLOSE).toEqual({
      unauthorised: { code: 4401, reason: "unauthorised" },
      tokenExpired: { code: 4001, reason: "token_expired" },
      idle: { code: 4408, reason: "idle" },
      limit: { code: 4429, reason: "room_limit_reached" },
    });
  });
});
