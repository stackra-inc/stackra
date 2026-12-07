/**
 * Stackra file contract:
 * Purpose: `reactsTo`, the event class a member class subscribes to: a listener's `handle` parameter, or a
 *          notification's trigger (its `recipients` parameter), which gen's generated listener reacts to (STA-3602).
 *          The targets that plan subscriptions (a consumed service's Encore subscription, its client's events, the
 *          cross-app inbox, the member graph, the subscriber check) read it, so a notification triggered by another
 *          service's event is subscribed exactly as a hand-written listener of that event.
 * Boundary: pure; undefined for any other class, a relay (`EventEnvelope`, which hears every event) and a
 *           notification with no event trigger (sent by hand). A refusal about the subscription names the class's own
 *           file, never the generated listener's.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4: a subscription is the event class a listener imports); ADR 0223 (as
 *                     amended by ADR 0294: a notification's trigger is its `recipients` parameter).
 */
import type { ClassRef } from "#core/types/class-ref.type";
import type { DeclaredClass } from "#core/types/declared-class.type";

/**
 * The event `declared` reacts to, when it is a listener or a notification with an event trigger.
 *
 * @example
 * reactsTo(orderReceiptNotification); // { name: "OrderPaid", from: "#stackra/clients/orders" }
 */
export function reactsTo(declared: DeclaredClass): ClassRef | undefined {
  return declared.kind === "listener" || declared.kind === "notification"
    ? declared.handle?.event
    : undefined;
}
