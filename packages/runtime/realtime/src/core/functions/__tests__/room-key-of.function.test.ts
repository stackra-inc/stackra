/**
 * Stackra file contract:
 * Purpose: unit tests of `roomKeyOf`: a tenant session keys the room by its tenant and the document; a platform
 *          session by `platform`.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0346 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { roomKeyOf } from "#core/functions/room-key-of.function";

describe("roomKeyOf", () => {
  it("keys a room by the session's tenant and the document", () => {
    expect(roomKeyOf({ scopeId: "ten_1" }, "pag_1")).toBe("ten_1:pag_1");
  });

  it("keys a platform session's room under platform", () => {
    expect(roomKeyOf({}, "pag_1")).toBe("platform:pag_1");
  });
});
