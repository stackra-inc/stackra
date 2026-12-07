/**
 * Stackra file contract:
 * Purpose: `notificationListeners`, the listener gen writes for each notification of the member (STA-3602): one
 *          `<Name>Listener` in `#stackra/notifications` per notification whose `recipients` parameter is an event (its
 *          trigger), injecting the `Notifier` port and the notification the container built, and reacting to that
 *          event. They are described as listener classes, so the wiring binds them, `registerListeners` subscribes
 *          them and a consumed service's event gets its subscription exactly as for a hand-written listener.
 * Boundary: pure; never part of `ir.classes`, so the manifest, the identity lock and the authored-class checks never
 *           see them: each target that binds or subscribes listeners reads them beside the member's own classes. A
 *           package or a service only (an app has no registrations), and only where the member is wired (on
 *           `@stackra/container`, `usesContainer`): `.stackra/gen/notifications.ts` is written only there, so the
 *           registrations never import a file gen did not write. A notification any own class already injects (a
 *           hand-written listener, or an action, job or service that sends it itself) is left to that class, so
 *           nothing sends twice; an abstract one, or one with no event trigger (sent by hand), gets none.
 * Runtime: isomorphic
 * Governing contract: ADR 0223 (as amended by ADR 0294: gen derives the trigger and writes the listener); ADR 0294
 *                     (decisions 4, 16 and 17); ADR 0260 (decision 4: a subscription is the event class).
 */
import { NOTIFICATIONS_SPECIFIER } from "#core/constants/notifications-specifier.constant";
import { NOTIFIER_PORT } from "#core/constants/notifier-port.constant";
import { usesContainer } from "#core/functions/uses-container.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The generated file the listeners are written to. */
const NOTIFICATIONS_FILE = ".stackra/gen/notifications.ts";

/**
 * The generated listener of each notification of `ir` that has an event trigger and that no own class injects, in
 * the order of `ir.classes`.
 *
 * @param ir - the member read by discovery.
 * @example
 * notificationListeners(ir).map((listener) => listener.name); // ["OrderReceiptNotificationListener"]
 */
export function notificationListeners(ir: MemberIR): DeclaredClass[] {
  if (ir.layout !== "package" && ir.layout !== "service") return [];
  // Off the container there is no wiring and no `.stackra/gen/notifications.ts`, so there is no listener to subscribe.
  if (!usesContainer(ir)) return [];
  // A class that injects a notification sends it itself: a hand-written listener (the wiring apps wrote before gen
  // did), or an action, job or service that calls `Notifier#notify` with it. Generating a listener as well would send
  // it twice, so any own class but a notification that injects it keeps it hand-wired.
  const handWired = new Set(
    ir.classes
      .filter((declared) => declared.kind !== "notification")
      .flatMap((declared) => declared.deps.map((dep) => `${dep.class.from}#${dep.class.name}`)),
  );
  return ir.classes.flatMap((declared): DeclaredClass[] => {
    const event = declared.kind === "notification" ? declared.handle?.event : undefined;
    if (
      event === undefined ||
      declared.abstract === true ||
      handWired.has(`${declared.importPath}#${declared.name}`)
    )
      return [];
    return [
      {
        name: `${declared.name}Listener`,
        kind: "listener",
        module: declared.module,
        file: NOTIFICATIONS_FILE,
        importPath: NOTIFICATIONS_SPECIFIER,
        options: {},
        deps: [
          { class: NOTIFIER_PORT, port: true },
          { class: { name: declared.name, from: declared.importPath } },
        ],
        facets: [],
        methods: ["handle"],
        handle: { event },
        refusals: [],
        statics: {},
        traits: [],
      },
    ];
  });
}
