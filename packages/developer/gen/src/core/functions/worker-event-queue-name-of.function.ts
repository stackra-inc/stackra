/**
 * Stackra file contract:
 * Purpose: `workerEventQueueNameOf`, the Cloudflare Queues name of an integration event topic on a Workers service:
 *          the engine's topic name (`encoreNameOf`, an adopted name included) of the manifest that publishes the wire
 *          (this service's, a relayed sibling's or a consumed service's), folded by `cloudflareQueueNameOf`. A
 *          publisher and each of its subscribers therefore name one queue alike, as `workerQueuesOf` lists it and the
 *          Workers entry keys its consumer.
 * Boundary: pure. A wire no manifest publishes is named by this service's manifest. Throws `cloudflareQueueNameOf`'s
 *           RangeError for a name Queues cannot take.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery); STA-2933 (adopted names).
 */
import type { StackraManifest } from "@stackra/contracts";

import { cloudflareQueueNameOf } from "#core/functions/cloudflare-queue-name-of.function";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The manifest that publishes `wire`: this one, a relayed sibling's or a consumed service's (this one when none). */
function publisherOf(ir: MemberIR, manifest: StackraManifest, wire: string): StackraManifest {
  const candidates = [
    manifest,
    ...(ir.publishers ?? []).map((publisher) => publisher.manifest),
    ...(ir.services ?? []).map((service) => service.manifest),
  ];
  return candidates.find((candidate) => integrationWireNames(candidate).includes(wire)) ?? manifest;
}

/**
 * The queue name of the integration event `wire` for `ir`.
 *
 * @param ir - the Workers service read by discovery, with its publishing siblings and consumed services.
 * @param manifest - the manifest built from `ir`.
 * @param wire - the event's wire name, `<module>.<name>.v<n>`.
 * @throws RangeError when the name does not fold into a Queues name.
 * @example
 * workerEventQueueNameOf(ir, manifest, "billing.invoice.issued.v2"); // "billing-event-billing-invoice-issued-v2"
 */
export function workerEventQueueNameOf(
  ir: MemberIR,
  manifest: StackraManifest,
  wire: string,
): string {
  return cloudflareQueueNameOf(encoreNameOf(publisherOf(ir, manifest, wire), "topic", wire));
}
