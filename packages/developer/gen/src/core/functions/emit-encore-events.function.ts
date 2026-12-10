/**
 * Stackra file contract:
 * Purpose: `emitEncoreEvents`, the events target of a service: `stackra-encore/<member>/events.ts`, one Encore Pub/Sub
 *          `Topic` per integration event its manifest publishes, registered with `registerBrokerTopics` under the
 *          event's `<module>.<name>.v<n>` wire name so the outbox's broker publisher reaches it; and, for a service with
 *          a relay listener, `stackra-encore/<member>/relay.ts`, one `Subscription` per integration topic of the
 *          product (its own and every publishing sibling's) that hands the envelope to its `InboxService`; and, for a
 *          service whose listeners take a `#stackra/clients/<service>` event, `stackra-encore/<member>/subscriptions.ts`,
 *          one `Subscription` per consumed event on the producer's generated topic, into the same inbox, which runs the
 *          typed listeners; a local listener of the service's own integration event gets one on its own topic too
 *          (STA-1302), so the broker driver still delivers it once, after commit.
 * Boundary: pure; reads the manifest's integration events (hosted packages' included, as the outbox publishes them)
 *           and `ir.publishers`; which subscriptions a service holds is `encoreSubscriptionsOf`'s, and every topic and
 *           subscription is named by `encoreNameOf`, so a name the manifest locks or adopts is the one Encore gets
 *           (STA-2933). A producer read from a contract package gets no subscription: its events reach the
 *           service through the generated inbox (`emitInbox`, ADR 0511 decisions 14 and 18). No producer is edited to add a subscriber: the relay service imports each producer's
 *           generated topic, so a new publishing service is heard on the relay's next gen run. A wire name two
 *           publishers share is subscribed once (the first, by service key). Delivery is at least once; the inbox
 *           claims the envelope id, so a redelivery runs nothing twice. Which `EventPublisher` driver runs is runtime
 *           configuration; the topics cost nothing while the in-process driver is used. A relay service gets no typed
 *           subscription for a wire name its relay already hears (the inbox runs the typed listeners from either).
 *           The cross-service topic imports are not yet checked by an Encore build (STA-597). Each subscription hands
 *           the inbox its topic's owning service (`InboxService.receiveFromTopic`), which is the verified producer
 *           (`ctx.producer`, STA-1792) only when the publishing relay's stamp names the same service: importing a
 *           producer's events file here registers its topics' publishers in this process too, and its event classes
 *           are importable, so the topic alone does not prove the sender. The generated boot gives each relay the wire
 *           names its service publishes, so a relay refuses another service's event before any topic sees it.
 *           Each delivery runs with the delivered message as `handlers.run`'s `consume` option (destination: the wire
 *           name), so it continues the producer's trace as a consumer span under the producer's correlation id (ADR
 *           0147 amendment of 2026-12-09 (b)).
 * Runtime: isomorphic
 * Governing contract: ADR 0509 (decision 7) and ADR 0511 (decision 11: the verified producer); ADR 0260 (decision 4: the relay hears every event; typed consumers by the event class); ADR 0141 (decision 2: the envelope, wire
 *                     names); ADR 0148 (decisions 3 and 6: Encore Pub/Sub in SaaS); ADR 0142 (decision 1: transports
 *                     are drivers); ADR 0078 (decisions 2 to 4: inbox deduplication).
 */
import type { StackraManifest } from "@stackra/contracts";
import { camelCase } from "@stackra/support";

import { BROKER_MESSAGE_IMPORT } from "#core/constants/broker-message-import.constant";
import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { encoreSubscriptionsOf } from "#core/functions/encore-subscriptions-of.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import type { EncoreTopicSource } from "#core/types/encore-topic-source.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The snake_case stem of a wire name: `orders.order.paid.v1` → `orders_order_paid_v1`. */
function stem(wire: string): string {
  return wire.replaceAll(/[^A-Za-z0-9]+/g, "_");
}

/** The exported topic constant of a wire name: `eventOrdersOrderPaidV1`. */
function topicConst(wire: string): string {
  return camelCase(`event_${stem(wire)}`);
}

/** The imports and the `receive` handler of a subscriptions file, into the service's inbox. */
function inboxPreamble(ir: MemberIR, imports: readonly string[]): string[] {
  return [
    ...encoreSetupImports(ir),
    'import type { EventEnvelope } from "@stackra/outbox/contracts";',
    'import { InboxService } from "@stackra/outbox/node";',
    'import { Subscription } from "encore.dev/pubsub";',
    "",
    BROKER_MESSAGE_IMPORT,
    ENCORE_APP_IMPORT,
    ...imports,
    "",
    "/**",
    " * Hands one delivered envelope to this service's inbox; the topic's owner is its producer when the relay's stamp",
    " * agrees. The run continues the envelope's trace as a consumer span of `topic`, under its correlation id.",
    " */",
    "function receive(message: BrokerMessage, owner: string, topic: string): Promise<void> {",
    "  return app.handlers.run(",
    "    async (container) => {",
    "      await container.get(InboxService).receiveFromTopic(message.body as EventEnvelope, owner);",
    "    },",
    "    { consume: { destination: topic, message } },",
    "  );",
    "}",
    "",
  ];
}

/**
 * The events, relay and subscriptions files of a service; none for a package, an app, or a service that neither
 * publishes, relays nor consumes another service's event.
 *
 * @example
 * emitEncoreEvents(ir, manifest).map((file) => file.path); // ["stackra-encore/orders/events.ts"]
 */
export function emitEncoreEvents(ir: MemberIR, manifest: StackraManifest): GeneratedFile[] {
  if (ir.layout !== "service") return [];
  const files: GeneratedFile[] = [];
  const own = integrationWireNames(manifest);
  if (own.length > 0) {
    const header = generatedHeader({
      from: "stackra.manifest.json (the integration events)",
      purpose: `the integration event topics of ${ir.package}: one Pub/Sub topic per wire name.`,
      boundary:
        "the outbox's broker publisher publishes each envelope to the topic of its wire name; subscribers are the " +
        "services that import a topic from here (a relay service imports all of them).",
      runtime: "node",
    });
    files.push({
      path: `${encoreServiceFolder(ir.member)}/events.ts`,
      content: [
        header,
        'import { registerBrokerTopics } from "@stackra/queue";',
        'import { Publisher, Topic } from "encore.dev/pubsub";',
        "",
        BROKER_MESSAGE_IMPORT,
        "",
        ...own.flatMap((wire) => [
          `/** The \`${wire}\` integration event. */`,
          `export const ${topicConst(wire)} = new Topic<BrokerMessage>(${JSON.stringify(encoreNameOf(manifest, "topic", wire))}, {`,
          '  deliveryGuarantee: "at-least-once",',
          "});",
          "",
        ]),
        // Encore refuses a bare topic handed around as a value ("invalid topic usage"); a publisher ref is how it may go.
        "registerBrokerTopics([",
        ...own.map(
          (wire) =>
            `  { name: ${JSON.stringify(wire)}, topic: ${topicConst(wire)}.ref<Publisher<BrokerMessage>>() },`,
        ),
        "]);",
        "",
      ].join("\n"),
    });
  }

  const plan = encoreSubscriptionsOf(ir, manifest);
  if (plan.relay !== undefined) files.push(relayFile(ir, manifest, plan.relay.sources));
  if (plan.typed.length > 0) files.push(subscriptionsFile(ir, manifest, plan.typed));
  return files;
}

/** The import line of each topic source. */
function importsOf(sources: readonly EncoreTopicSource[]): string[] {
  return sources.map(
    ({ from, wires }) =>
      `import { ${wires.map(topicConst).join(", ")} } from ${JSON.stringify(from)};`,
  );
}

/**
 * The service that owns the topic of `wire`, which its subscription hands `InboxService.receiveFromTopic`: a topic is
 * declared only in its publishing service's generated events file, and the inbox takes the owner as the verified
 * producer only when the relay's stamp agrees (STA-1792). `member` when no source names it.
 */
function producerOf(sources: readonly EncoreTopicSource[], wire: string, member: string): string {
  return sources.find((source) => source.wires.includes(wire))?.producer ?? member;
}

/** `relay.ts`: one subscription per integration topic of the product, into the inbox. */
function relayFile(
  ir: MemberIR,
  manifest: StackraManifest,
  sources: readonly EncoreTopicSource[],
): GeneratedFile {
  const header = generatedHeader({
    from: "stackra.manifest.json of this service and of every publishing service beside it",
    purpose: `the relay subscriptions of ${ir.package}: every integration topic of the product, into its inbox.`,
    boundary:
      "each delivery runs InboxService#receive in the server app, so the inbox claims the event id once and hands " +
      "the envelope to the relays (and to any typed listener of it); a new publisher is heard on the next gen run.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/relay.ts`,
    content: [
      header,
      ...inboxPreamble(ir, importsOf(sources)),
      ...sources
        .flatMap((source) => source.wires)
        .flatMap((wire) => [
          `/** Relays \`${wire}\`. */`,
          `export const ${topicConst(wire)}Relay = new Subscription(${topicConst(wire)}, ${JSON.stringify(encoreNameOf(manifest, "subscription", `relay ${wire}`))}, {`,
          `  handler: (message) => receive(message, ${JSON.stringify(producerOf(sources, wire, ir.member))}, ${JSON.stringify(wire)}),`,
          "});",
          "",
        ]),
    ].join("\n"),
  };
}

/**
 * `subscriptions.ts`: one `Subscription` per consumed wire name on the producer's generated topic (its own from
 * `./events`, STA-1302), into the inbox, which runs the typed listeners. With the broker `EventPublisher` driver the
 * outbox publishes only to the topic, so without the own-topic subscription a local listener would never run; the
 * inbox claims the event id, so it still runs once, after commit.
 */
function subscriptionsFile(
  ir: MemberIR,
  manifest: StackraManifest,
  sources: readonly EncoreTopicSource[],
): GeneratedFile {
  const header = generatedHeader({
    from: "the listeners of integration events (own and #stackra/clients/<service>) and the stackra.manifest.json files",
    purpose: `the typed event subscriptions of ${ir.package}: one per consumed integration event, into its inbox.`,
    boundary:
      "each delivery runs InboxService#receive in the server app, so the inbox claims the event id once and runs the " +
      "typed listeners of it; the producer is never edited, and a new consumed event is subscribed on the next gen run.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/subscriptions.ts`,
    content: [
      header,
      ...inboxPreamble(ir, importsOf(sources)),
      ...sources
        .flatMap((source) => source.wires)
        .flatMap((wire) => [
          `/** Delivers \`${wire}\` to this service's typed listeners. */`,
          `export const ${topicConst(wire)}Subscription = new Subscription(${topicConst(wire)}, ${JSON.stringify(encoreNameOf(manifest, "subscription", wire))}, {`,
          `  handler: (message) => receive(message, ${JSON.stringify(producerOf(sources, wire, ir.member))}, ${JSON.stringify(wire)}),`,
          "});",
          "",
        ]),
    ].join("\n"),
  };
}
