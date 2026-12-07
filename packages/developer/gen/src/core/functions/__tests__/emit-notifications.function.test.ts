/**
 * Stackra file contract:
 * Purpose: unit tests of `emitNotifications` (STA-3602): one listener class per notification with an event trigger,
 *          which hands each occurrence to the `Notifier` with the notification the container built, its event and
 *          notification imported as types; no file when no notification needs a listener.
 * Boundary: test only; asserts on the generated source text of the notifications IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0223 (as amended by ADR 0294).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitNotifications } from "#core/functions/emit-notifications.function";
import { NOTIFICATIONS_IR, notification } from "#core/__tests__/fixtures/notifications-ir.fixture";

describe("emitNotifications", () => {
  const content = emitNotifications(NOTIFICATIONS_IR) ?? "";

  it("writes a listener per triggered notification that calls the Notifier", () => {
    expect(content).toContain(
      [
        "export class TicketAnsweredNotificationListener extends Listener {",
        "  /** The port that sends it; config `notifications.driver` picks the driver. */",
        "  private readonly notifier: Notifier;",
      ].join("\n"),
    );
    expect(content).toContain(
      "  constructor(notifier: Notifier, notification: TicketAnsweredNotification) {\n    super();",
    );
    expect(content).toContain(
      [
        "  async handle(event: TicketAnswered): Promise<void> {",
        "    await this.notifier.notify(this.notification, event);",
        "  }",
      ].join("\n"),
    );
    expect(content).toContain("export class TicketClosedNotificationListener extends Listener {");
    expect(content).toContain("  async handle(event: TicketClosed): Promise<void> {");
    expect(content).not.toContain("InviteNotification");
  });

  it("imports the base and the port as values, the events and notifications as types", () => {
    expect(content).toContain('import { Listener } from "@stackra/events";');
    expect(content).toContain('import { Notifier } from "@stackra/notifications";');
    expect(content).toContain(
      'import type { TicketAnswered } from "#modules/support/events/ticket-answered.event";',
    );
    expect(content).toContain(
      'import type { TicketAnsweredNotification } from "#modules/support/notifications/ticket-answered.notification";',
    );
    expect(content).toContain('import type { TicketClosed } from "#stackra/clients/crm";');
  });

  it("writes nothing when no notification has an event trigger", () => {
    expect(
      emitNotifications({ ...NOTIFICATIONS_IR, classes: [notification("InviteNotification")] }),
    ).toBeUndefined();
  });
});
