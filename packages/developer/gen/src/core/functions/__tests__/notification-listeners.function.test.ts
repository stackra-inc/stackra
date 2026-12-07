/**
 * Stackra file contract:
 * Purpose: unit tests of `notificationListeners` (STA-3602): one generated listener per notification with an event
 *          trigger, in `#stackra/notifications`, injecting the `Notifier` port and the notification and reacting to its
 *          trigger; none for a notification sent by hand, an abstract one, one a hand-written listener injects, or an
 *          app.
 * Boundary: test only; runs on the notifications IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0223 (as amended by ADR 0294).
 */
import { describe, expect, it } from "@stackra/testing";

import { notificationListeners } from "#core/functions/notification-listeners.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import { NOTIFICATIONS_IR, notification } from "#core/__tests__/fixtures/notifications-ir.fixture";

describe("notificationListeners", () => {
  it("writes one listener per notification with an event trigger, in class order", () => {
    const listeners = notificationListeners(NOTIFICATIONS_IR);
    expect(listeners.map((listener) => listener.name)).toEqual([
      "TicketAnsweredNotificationListener",
      "TicketClosedNotificationListener",
    ]);
    expect(listeners[0]).toMatchObject({
      kind: "listener",
      module: "support",
      file: ".stackra/gen/notifications.ts",
      importPath: "#stackra/notifications",
      deps: [
        { class: { name: "Notifier", from: "@stackra/notifications" }, port: true },
        {
          class: {
            name: "TicketAnsweredNotification",
            from: "#modules/support/notifications/ticket-answered.notification",
          },
        },
      ],
      handle: {
        event: { name: "TicketAnswered", from: "#modules/support/events/ticket-answered.event" },
      },
    });
    expect(listeners[1]?.handle).toEqual({
      event: { name: "TicketClosed", from: "#stackra/clients/crm" },
    });
  });

  it("leaves a notification a hand-written listener injects to that listener", () => {
    const hand: DeclaredClass = {
      ...notification("TicketAnsweredNotification"),
      name: "SendTicketAnsweredListener",
      kind: "listener",
      file: "src/modules/support/listeners/send-ticket-answered.listener.ts",
      importPath: "#modules/support/listeners/send-ticket-answered.listener",
      deps: [
        { class: { name: "Notifier", from: "@stackra/notifications" }, port: true },
        {
          class: {
            name: "TicketAnsweredNotification",
            from: "#modules/support/notifications/ticket-answered.notification",
          },
        },
      ],
    };
    const listeners = notificationListeners({
      ...NOTIFICATIONS_IR,
      classes: [...NOTIFICATIONS_IR.classes, hand],
    });
    expect(listeners.map((listener) => listener.name)).toEqual([
      "TicketClosedNotificationListener",
    ]);
  });

  it("writes none for an abstract notification, or in an app", () => {
    const abstract = notification("BaseNotification", {
      abstract: true,
      handle: { event: { name: "TicketClosed", from: "#stackra/clients/crm" } },
    });
    expect(notificationListeners({ ...NOTIFICATIONS_IR, classes: [abstract] })).toEqual([]);
    expect(notificationListeners({ ...NOTIFICATIONS_IR, layout: "app" })).toEqual([]);
  });
});
