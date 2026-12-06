/**
 * Stackra file contract:
 * Purpose: unit tests of the room object names (`channelRoomOf`, `subscriberRoomOf`, `memberRoomOf`): a channel's
 *          audience object is the channel without its module, and a malformed or foreign channel has none; a
 *          subscriber joins its tenant's object, or its principal's without a tenant; a document room is named by its
 *          tenant and document.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { channelRoomOf } from "#worker/functions/channel-room-of.function";
import { memberRoomOf } from "#worker/functions/member-room-of.function";
import { subscriberRoomOf } from "#worker/functions/subscriber-room-of.function";

describe("room names", () => {
  it("names a channel's audience object", () => {
    expect(channelRoomOf("tenant.ten_1.orders")).toEqual({
      audience: "tenant",
      id: "ten_1",
      room: "tenant.ten_1",
    });
    expect(channelRoomOf("principal.usr_1.inbox")).toEqual({
      audience: "principal",
      id: "usr_1",
      room: "principal.usr_1",
    });
    for (const channel of [
      "tenant.ten_1",
      "tenant.ten_1.orders.x",
      "shop.ten_1.orders",
      "tenant..orders",
      "tenant.ten_1.",
    ])
      expect(channelRoomOf(channel)).toBeUndefined();
  });

  it("puts a subscriber in its tenant's object, or its principal's without a tenant", () => {
    expect(subscriberRoomOf({ principalId: "usr_1", scopeId: "ten_1" })).toBe("tenant.ten_1");
    expect(subscriberRoomOf({ principalId: "usr_1" })).toBe("principal.usr_1");
  });

  it("names a document room by its tenant and document", () => {
    expect(memberRoomOf({ scopeId: "ten_1" }, "pag_1")).toBe("room:ten_1:pag_1");
    expect(memberRoomOf({}, "pag_1")).toBe("room:platform:pag_1");
  });
});
