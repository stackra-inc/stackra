/**
 * Stackra file contract:
 * Purpose: `emitNotifications`, the member's `#stackra/notifications` (`.stackra/gen/notifications.ts`): one listener
 *          class per notification with an event trigger (`notificationListeners`), which hands each occurrence of that
 *          event to the `Notifier` port with the notification instance the container built. The wiring binds each
 *          listener and the registrations subscribe it, so an app wires no notification by hand (STA-3602).
 * Boundary: pure. Written only when a notification needs a listener. A listener is a plain `extends Listener`: it runs
 *           after the commit, in process, and the `Notifier` driver queues the delivery itself (the `notifications`
 *           driver on the notifications service), so no runway queue is assumed. Throwing records a failure for this
 *           listener only. Fields are assigned in the constructor, never parameter properties, so the file is
 *           erasable syntax.
 * Runtime: isomorphic
 * Governing contract: ADR 0223 (as amended by ADR 0294: gen derives the trigger and writes the listener); ADR 0294
 *                     (decisions 4, 16 and 25); ADR 0266 (config picks the `Notifier` driver).
 */
import { NOTIFIER_PORT } from "#core/constants/notifier-port.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import { notificationListeners } from "#core/functions/notification-listeners.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The notification listeners file of `ir`, or undefined when no notification needs a listener.
 *
 * @param ir - the member read by discovery.
 * @example
 * emitNotifications(ir); // "...export class OrderReceiptNotificationListener extends Listener {..."
 */
export function emitNotifications(ir: MemberIR): string | undefined {
  const listeners = notificationListeners(ir);
  if (listeners.length === 0) return undefined;
  const imports = new Map<string, Map<string, boolean>>([
    ["@stackra/events", new Map([["Listener", false]])],
    [NOTIFIER_PORT.from, new Map([[NOTIFIER_PORT.name, false]])],
  ]);
  /** Imports `name` from `from` once; a value import wins over a type-only one. */
  const use = (from: string, name: string, typeOnly: boolean): void => {
    const names = imports.get(from) ?? new Map<string, boolean>();
    names.set(name, typeOnly && (names.get(name) ?? true));
    imports.set(from, names);
  };
  const classes: string[] = [];
  for (const listener of listeners) {
    const [, notification] = listener.deps;
    const event = listener.handle?.event;
    if (notification === undefined || event === undefined) continue;
    use(notification.class.from, notification.class.name, true);
    use(event.from, event.name, true);
    classes.push(
      `/** Sends \`${notification.class.name}\` for each \`${event.name}\`, after the commit. */`,
      `export class ${listener.name} extends Listener {`,
      "  /** The port that sends it; config `notifications.driver` picks the driver. */",
      `  private readonly notifier: ${NOTIFIER_PORT.name};`,
      "",
      "  /** The notification, built by the container with its own dependencies. */",
      `  private readonly notification: ${notification.class.name};`,
      "",
      "  /**",
      "   * @param notifier - the `Notifier` port.",
      "   * @param notification - the notification to send.",
      "   */",
      `  constructor(notifier: ${NOTIFIER_PORT.name}, notification: ${notification.class.name}) {`,
      "    super();",
      "    this.notifier = notifier;",
      "    this.notification = notification;",
      "  }",
      "",
      "  /** Hands one occurrence to the `Notifier`: its recipients, data and channels are the notification's. */",
      `  async handle(event: ${event.name}): Promise<void> {`,
      "    await this.notifier.notify(this.notification, event);",
      "  }",
      "}",
      "",
    );
  }
  const header = generatedHeader({
    from: "the notification classes under src/ and the event class each one's `recipients` parameter names",
    purpose: `the notification listeners of ${ir.package}: one per notification with an event trigger, which sends it through the \`Notifier\` port.`,
    boundary:
      "the wiring binds each listener with the `Notifier` and its notification, and the registrations subscribe it " +
      "to its event; a notification a hand-written listener injects gets none here.",
    runtime: "isomorphic",
  });
  return [header, ...importLines(imports), "", ...classes].join("\n");
}
