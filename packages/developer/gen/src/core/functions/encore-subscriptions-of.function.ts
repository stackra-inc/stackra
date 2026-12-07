/**
 * Stackra file contract:
 * Purpose: `encoreSubscriptionsOf`, the Pub/Sub subscriptions a service holds on integration topics. A service with a
 *          relay listener subscribes to every integration topic of the product: its own (`./events`) and each
 *          publishing sibling's (that sibling's generated events file), a wire name two publishers share once (the
 *          first). A service whose listeners take a `#stackra/clients/<service>` event, or one of its own integration
 *          events (STA-1302), subscribes to each consumed wire name on the producer's topic, except one the relay
 *          already hears or the producer does not publish (a `client_event_unknown` refusal of the clients target).
 * Boundary: pure; reads the manifest, `ir.publishers` and `ir.services`. A producer read from a contract package gets
 *           no subscription: its events reach the service through the generated inbox (ADR 0511 decisions 14 and 18).
 *           The one plan `emitEncoreEvents` writes and `encoreResourcesOf` locks. Each source names the service that
 *           owns its topics, the verified producer its subscriptions hand the inbox (STA-1792).
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (decision 4: the relay hears every event; typed consumers by the event class); ADR 0511
 *                     (decisions 14 and 18); STA-1302; STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";

import { CLIENTS_SPECIFIER } from "#core/constants/clients-specifier.constant";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import { serviceManifest } from "#core/functions/service-manifest.function";
import { reactsTo } from "#core/functions/reacts-to.function";
import type { EncoreSubscriptionPlan } from "#core/types/encore-subscription-plan.type";
import type { EncoreTopicSource } from "#core/types/encore-topic-source.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The relay's sources: own topics first, then each sibling's; the first publisher of a wire name wins. */
function relayOf(ir: MemberIR, own: readonly string[]): EncoreSubscriptionPlan["relay"] {
  const relay = ir.classes.find(
    (declared) => declared.kind === "listener" && declared.handle?.relay === true,
  );
  if (relay === undefined) return undefined;
  const candidates = [
    ...(own.length > 0 ? [{ from: "./events", wires: own, producer: ir.member }] : []),
    ...(ir.publishers ?? [])
      .filter((publisher) => publisher.member !== ir.member)
      .map((publisher) => ({
        from: `../../../${publisher.folder}/${encoreServiceFolder(publisher.member)}/events`,
        wires: integrationWireNames(publisher.manifest),
        producer: publisher.member,
      })),
  ];
  const seen = new Set<string>();
  const sources: EncoreTopicSource[] = [];
  for (const { from, wires, producer } of candidates) {
    const fresh = wires.filter((wire) => !seen.has(wire));
    if (fresh.length === 0) continue;
    for (const wire of fresh) seen.add(wire);
    sources.push({ from, wires: fresh, producer });
  }
  return sources.length === 0 ? undefined : { class: relay.name, sources };
}

/**
 * The subscriptions of a service; empty for a package, an app, or a service that neither relays nor consumes.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the service's manifest, as this run built it.
 * @example
 * encoreSubscriptionsOf(shippingIr, manifest).typed; // [{ from: "../../../commerce/stackra-encore/commerce/events", wires: ["commerce.order.paid.v1"], producer: "commerce" }]
 */
export function encoreSubscriptionsOf(
  ir: MemberIR,
  manifest: StackraManifest,
): EncoreSubscriptionPlan {
  if (ir.layout !== "service") return { typed: [], listeners: {} };
  const relay = relayOf(ir, integrationWireNames(manifest));
  const heard = new Set(relay?.sources.flatMap((source) => source.wires) ?? []);
  const byService = new Map<string, Set<string>>();
  const listeners: Record<string, string> = {};
  for (const declared of ir.classes) {
    // A listener's event, or a notification's trigger, which gen's generated listener reacts to (STA-3602).
    const event = reactsTo(declared);
    if (event === undefined) continue;
    // An own event (its own module, a hosted package's, or its own client path) is on its own topic.
    const service = event.from.startsWith(CLIENTS_SPECIFIER)
      ? event.from.slice(CLIENTS_SPECIFIER.length)
      : ir.member;
    // A contract-only producer lives in another app: its events come through the inbox, never a topic (ADR 0511 d14).
    if (ir.services?.find((candidate) => candidate.member === service)?.package !== undefined)
      continue;
    const events = service === ir.member ? manifest.events : serviceManifest(ir, service)?.events;
    const entry = (events ?? []).find(
      (candidate) => candidate.kind === "integration" && candidate["class"] === event.name,
    );
    const wire = entry?.["name"];
    if (typeof wire !== "string" || heard.has(wire)) continue;
    byService.set(service, (byService.get(service) ?? new Set()).add(wire));
    listeners[wire] ??= declared.name;
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const services = [...byService].sort(([left], [right]) => (left < right ? -1 : 1));
  // First consuming import of a wire name wins, as in the relay.
  const seen = new Set<string>();
  const typed: EncoreTopicSource[] = [];
  for (const [service, wires] of services) {
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const fresh = [...wires].filter((wire) => !seen.has(wire)).sort();
    if (fresh.length === 0) continue;
    for (const wire of fresh) seen.add(wire);
    const folder =
      ir.services?.find((candidate) => candidate.member === service)?.folder ?? service;
    typed.push({
      from:
        service === ir.member
          ? "./events"
          : `../../../${folder}/${encoreServiceFolder(service)}/events`,
      wires: fresh,
      producer: service,
    });
  }
  return { ...(relay !== undefined ? { relay } : {}), typed, listeners };
}
