/**
 * Stackra file contract:
 * Purpose: `workerQueuesOf`, the Cloudflare Queues of a Workers service: one per job queue of `jobQueues(manifest)`
 *          (`queue.<name>`, carries jobs, consumed here) and one per integration event topic the service publishes or
 *          subscribes (`integrationWireNames`, and the wires of `encoreSubscriptionsOf`; carries events; consumed when
 *          the service subscribes), each with its producer binding from runway's `queue.broker.cloudflareQueues`
 *          (`bindingPrefix` plus the SCREAMING_SNAKE topic, or its `bindings` override: `workerQueueBindingOf`, the
 *          mirror of the runtime's rule).
 * Boundary: pure. The queue names equal the engine's topic names (`encoreNameOf`, folded by `cloudflareQueueNameOf`),
 *           so an app can move between targets without renaming a queue: a job queue's name is this service's, an
 *           event's is its publisher's (this manifest's, a relayed sibling's, or a consumed service's), so a publisher
 *           and its subscriber name one queue alike. The binding settings are read from the environments that send the
 *           service to Workers (every runway environment when the IR names none); settings that differ between them
 *           throw, since one build's facts carry one set. Two topics folding into one queue name or one binding throw,
 *           naming what they share. Empty for a package or an app.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery); ADR 0260 (decision 4: the relay hears every
 *                     event); STA-2933 (adopted names).
 */
import type { StackraManifest } from "@stackra/contracts";

import { cloudflareQueueNameOf } from "#core/functions/cloudflare-queue-name-of.function";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreSubscriptionsOf } from "#core/functions/encore-subscriptions-of.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import { jobQueues } from "#core/functions/job-queues.function";
import { workerQueueBindingOf } from "#core/functions/worker-queue-binding-of.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The runway config key of the broker settings (`BrokerConfig`'s key). */
const BROKER_KEY = "queue.broker";

/** The shipped defaults of `queue.broker.cloudflareQueues`' naming fields (`BROKER_CONFIG_SCHEMA`'s). */
const DEFAULTS = Object.freeze({ bindingPrefix: "QUEUE_", bindings: {} });

/** The binding naming settings of `queue.broker.cloudflareQueues`. */
interface BindingSettings {
  readonly bindingPrefix: string;
  readonly bindings: Readonly<Record<string, string>>;
}

/**
 * The binding naming settings runway gives the service's Workers environments.
 *
 * @throws Error when two of those environments name bindings differently.
 */
function settingsOf(ir: MemberIR): BindingSettings {
  const config = ir.runwayConfig ?? {};
  const environments = ir.workers?.environments ?? Object.keys(config);
  const found = new Map<string, BindingSettings>();
  for (const environment of environments) {
    const value = config[environment]?.[BROKER_KEY]?.["cloudflareQueues"] as
      | Partial<BindingSettings>
      | undefined;
    const settings: BindingSettings = {
      bindingPrefix: value?.bindingPrefix ?? DEFAULTS.bindingPrefix,
      bindings: value?.bindings ?? DEFAULTS.bindings,
    };
    found.set(JSON.stringify(settings), settings);
  }
  if (found.size > 1)
    throw new Error(
      `${ir.member}: runway's queue.broker.cloudflareQueues names bindings differently across ${environments.join(", ")}; one Workers build carries one set`,
    );
  return [...found.values()][0] ?? DEFAULTS;
}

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
 * The queues of `ir`.
 *
 * @throws Error when the Workers environments name bindings differently.
 * @throws RangeError when a queue name does not fold into a Queues name, or two topics share a queue name or binding.
 * @example
 * workerQueuesOf(ir, manifest); // [{ name: "billing-queue-default", binding: "QUEUE_QUEUE_DEFAULT", consume: true, carries: "jobs" }]
 */
export function workerQueuesOf(
  ir: MemberIR,
  manifest: StackraManifest,
): WorkerBuildFacts["queues"] {
  if (ir.layout !== "service") return [];
  const settings = settingsOf(ir);
  const rows: { name: string; binding: string; consume: boolean; carries: "jobs" | "events" }[] =
    [];
  for (const queue of jobQueues(manifest)) {
    const topic = `queue.${queue}`;
    rows.push({
      name: cloudflareQueueNameOf(encoreNameOf(manifest, "topic", topic)),
      binding: workerQueueBindingOf(topic, settings),
      consume: true,
      carries: "jobs",
    });
  }
  const plan = encoreSubscriptionsOf(ir, manifest);
  const subscribed = new Set([
    ...(plan.relay?.sources ?? []).flatMap((source) => source.wires),
    ...plan.typed.flatMap((source) => source.wires),
  ]);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds
  const wires = [...new Set([...integrationWireNames(manifest), ...subscribed])].sort();
  for (const wire of wires)
    rows.push({
      name: cloudflareQueueNameOf(encoreNameOf(publisherOf(ir, manifest, wire), "topic", wire)),
      binding: workerQueueBindingOf(wire, settings),
      consume: subscribed.has(wire),
      carries: "events",
    });
  for (const field of ["name", "binding"] as const) {
    const seen = new Set<string>();
    for (const row of rows) {
      if (seen.has(row[field]))
        throw new RangeError(
          `${ir.member}: two Cloudflare queues share the ${field} "${row[field]}"; set queue.broker.cloudflareQueues.bindings or adopt distinct names`,
        );
      seen.add(row[field]);
    }
  }
  return rows.map((row) => Object.freeze(row));
}
