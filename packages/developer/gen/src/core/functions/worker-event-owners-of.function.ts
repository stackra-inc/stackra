/**
 * Stackra file contract:
 * Purpose: `workerEventOwnersOf`, for each event queue a Workers service consumes, the member of the service that owns
 *          its topic: the `producer` of the subscription source that lists the wire (`encoreSubscriptionsOf`, the relay's
 *          sources first, then the typed ones), keyed by the queue name `workerEventQueueNameOf` gives. The Workers
 *          entry hands it to `consumeEventBatch`, which passes it to `InboxService.receiveFromTopic`, exactly as each
 *          engine subscription hands its topic's owner (STA-1792).
 * Boundary: pure. The first source that lists a wire wins, as on the engine target (a relay service gets no typed
 *           subscription for a wire its relay hears). Empty for a package, an app, or a service that subscribes to
 *           nothing. The owner is not proof of the sender: the inbox takes it as the verified producer only when the
 *           publishing relay's stamp names the same service.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (decision 11: the verified producer); ADR 0260 (decision 4).
 */
import type { StackraManifest } from "@stackra/contracts";

import { encoreSubscriptionsOf } from "#core/functions/encore-subscriptions-of.function";
import { workerEventQueueNameOf } from "#core/functions/worker-event-queue-name-of.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The owning service of each consumed event queue of `ir`, by queue name (without Runway's queue prefix).
 *
 * @param ir - the Workers service read by discovery.
 * @param manifest - the manifest built from `ir`.
 * @throws RangeError when a queue name does not fold into a Queues name.
 * @example
 * workerEventOwnersOf(ir, manifest).get("billing-event-billing-invoice-issued-v2"); // "billing"
 */
export function workerEventOwnersOf(
  ir: MemberIR,
  manifest: StackraManifest,
): ReadonlyMap<string, string> {
  const owners = new Map<string, string>();
  if (ir.layout !== "service") return owners;
  const plan = encoreSubscriptionsOf(ir, manifest);
  for (const source of [...(plan.relay?.sources ?? []), ...plan.typed])
    for (const wire of source.wires) {
      const queue = workerEventQueueNameOf(ir, manifest, wire);
      if (!owners.has(queue)) owners.set(queue, source.producer);
    }
  return owners;
}
