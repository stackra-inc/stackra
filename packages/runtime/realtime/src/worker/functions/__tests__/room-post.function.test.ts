/**
 * Stackra file contract:
 * Purpose: unit tests of `roomPost`: a JSON POST to the internal origin and path, with the body as JSON.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { ROOM_OBJECT_PROTOCOL } from "#worker/constants/room-object-protocol.constant";
import { roomPost } from "#worker/functions/room-post.function";

describe("roomPost", () => {
  it("builds an internal JSON POST", async () => {
    const request = roomPost(ROOM_OBJECT_PROTOCOL.register, { room: "tenant.ten_1" });
    expect(request.method).toBe("POST");
    expect(request.url).toBe("https://realtime-room.internal/register");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(await request.json()).toEqual({ room: "tenant.ten_1" });
  });
});
