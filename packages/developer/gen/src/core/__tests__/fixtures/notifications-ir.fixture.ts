/**
 * Stackra file contract:
 * Purpose: the notification fixtures (STA-3602): `notification(name, extra)`, a notification class of the `support`
 *          module, and `NOTIFICATIONS_IR`, a `helpdesk` service with `TicketAnsweredNotification` (triggered by its own
 *          `TicketAnswered` event, with a `.mail.tsx` body), `TicketClosedNotification` (triggered by another service's
 *          event, through `#stackra/clients/crm`, with no body) and `InviteNotification` (sent by hand: no trigger).
 * Boundary: test data only; never imported by package code. The service declares no lang catalogue, so the mail
 *           registration carries empty loaders.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0223 (as amended by ADR 0294: gen writes the listener and
 *                     registers the mail bodies).
 */
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A notification class of the `support` module, named `name`, with `extra` fields (its trigger, its body). */
export function notification(name: string, extra: Partial<DeclaredClass> = {}): DeclaredClass {
  const stem = name
    .replace(/Notification$/, "")
    .replaceAll(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase();
  return {
    name,
    kind: "notification",
    module: "support",
    file: `src/modules/support/notifications/${stem}.notification.ts`,
    importPath: `#modules/support/notifications/${stem}.notification`,
    options: { category: "transactional" },
    deps: [],
    facets: [],
    methods: ["recipients", "mail"],
    refusals: [],
    statics: {},
    traits: [],
    ...extra,
  };
}

/** The `TicketAnswered` event of the `support` module. */
const TICKET_ANSWERED: DeclaredClass = {
  name: "TicketAnswered",
  kind: "integration_event",
  module: "support",
  file: "src/modules/support/events/ticket-answered.event.ts",
  importPath: "#modules/support/events/ticket-answered.event",
  options: {},
  deps: [],
  facets: [],
  methods: [],
  refusals: [],
  statics: {},
  traits: [],
};

/** A helpdesk service with three notifications: own trigger and body, consumed trigger, and none. */
export const NOTIFICATIONS_IR: MemberIR = {
  member: "helpdesk",
  package: "@acme/service-helpdesk",
  version: "0.1.0",
  layout: "service",
  modules: ["support"],
  classes: [
    TICKET_ANSWERED,
    notification("TicketAnsweredNotification", {
      handle: { event: { name: "TicketAnswered", from: TICKET_ANSWERED.importPath } },
      mail: {
        name: "TicketAnsweredMail",
        from: "#modules/support/notifications/ticket-answered.mail",
      },
    }),
    notification("TicketClosedNotification", {
      handle: { event: { name: "TicketClosed", from: "#stackra/clients/crm" } },
    }),
    notification("InviteNotification"),
  ],
  shapes: [],
  enums: [],
  files: [],
  dependencies: [],
  errors: [],
};
