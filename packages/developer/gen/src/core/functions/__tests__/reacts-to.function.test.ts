/**
 * Stackra file contract:
 * Purpose: unit tests of `reactsTo` (STA-3602): a listener's event, a notification's trigger, and nothing for a
 *          relay, a notification sent by hand or another kind.
 * Boundary: test only; runs on the notifications IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0260 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { reactsTo } from "#core/functions/reacts-to.function";
import { notification } from "#core/__tests__/fixtures/notifications-ir.fixture";

describe("reactsTo", () => {
  const event = { name: "TicketClosed", from: "#stackra/clients/crm" };

  it("reads a notification's trigger and a listener's event", () => {
    expect(reactsTo(notification("TicketClosedNotification", { handle: { event } }))).toEqual(
      event,
    );
    expect(
      reactsTo({
        ...notification("CloseOnTicketClosedListener", { handle: { event } }),
        kind: "listener",
      }),
    ).toEqual(event);
  });

  it("reads nothing for a relay, a notification sent by hand or another kind", () => {
    expect(
      reactsTo({ ...notification("RelayListener", { handle: { relay: true } }), kind: "listener" }),
    ).toBeUndefined();
    expect(reactsTo(notification("InviteNotification"))).toBeUndefined();
    expect(
      reactsTo({ ...notification("CloseAction", { handle: { event } }), kind: "action" }),
    ).toBeUndefined();
  });
});
