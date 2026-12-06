/**
 * Stackra file contract:
 * Purpose: unit tests of `isRealtimeTokenClaims`: well-formed channel and room claims pass; a wrong kind, an empty id,
 *          a non-finite expiry, a session without a principal or with non-string permissions, and a room without a
 *          document or `mayEdit` do not.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { isRealtimeTokenClaims } from "#core/functions/is-realtime-token-claims.function";

const SESSION = {
  principalId: "usr_1",
  scopeId: "ten_1",
  realm: "tenant",
  permissions: ["a.b.read"],
};

const CHANNEL = { kind: "channel", id: "t1", expiresAt: 1000, session: SESSION };

const ROOM = { ...CHANNEL, kind: "room", document: "pag_1", mayEdit: false };

describe("isRealtimeTokenClaims", () => {
  it("accepts channel and room claims", () => {
    expect(isRealtimeTokenClaims(CHANNEL)).toBe(true);
    expect(isRealtimeTokenClaims(ROOM)).toBe(true);
    expect(
      isRealtimeTokenClaims({ ...CHANNEL, session: { principalId: "usr_1", permissions: [] } }),
    ).toBe(true);
  });

  it("refuses malformed claims", () => {
    for (const value of [
      null,
      "claims",
      { ...CHANNEL, kind: "broadcast" },
      { ...CHANNEL, id: "" },
      { ...CHANNEL, expiresAt: Number.NaN },
      { ...CHANNEL, expiresAt: "1000" },
      { ...CHANNEL, session: { ...SESSION, principalId: "" } },
      { ...CHANNEL, session: { ...SESSION, permissions: [1] } },
      { ...CHANNEL, session: { ...SESSION, scopeId: 7 } },
      { ...ROOM, document: "" },
      { ...ROOM, mayEdit: "yes" },
    ])
      expect(isRealtimeTokenClaims(value)).toBe(false);
  });
});
