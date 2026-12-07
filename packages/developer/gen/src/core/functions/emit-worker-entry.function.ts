/**
 * Stackra file contract:
 * Purpose: `emitWorkerEntry`, `.stackra/entry/worker.ts` of a Workers service: imports the registrations, the wiring
 *          narrowed to worker-loadable candidates (`#stackra/wiring.worker`), the route table, the Workers boot
 *          (`#stackra/boot.worker`), Runway's values, the queue handlers (`workerQueuesOf`: a consumed job queue runs
 *          `consumeJobBatch`, a consumed event queue `consumeEventBatch`), the Cron Trigger plan (`cronTriggerPlanOf`
 *          over `workerCronsOf`'s rows, a const `CronTriggerPlan`) with the handler of each named minute task it lists
 *          (`WORKER_CRON_TASKS`: `relay` is the outbox relay `relayOutbox`, `sweep` the queue's overdue-job sweep
 *          `publishDueJobs`, `workflows` the native workflow runner's `tickWorkflows`), every expression dispatched by
 *          `dispatchScheduled`, and the invocation scope and upgrade hook of the selected drivers
 *          (`hyperdriveInvocation` when a Workers environment selects `database.driver: hyperdrive`,
 *          `routeRealtimeUpgrade` for `realtime.driver: durable_object`). The deployment identity is written where the
 *          engine target's boot and subscriptions carry it (STA-1792): `relayOutbox(container, { service, publishes })`
 *          with the member and its manifest's integration wire names (`integrationWireNames`), so every envelope names
 *          its producer and the relay refuses another service's event; and each event queue's consumer is
 *          `consumeEventBatch(batch, container, "<owner>")` with its topic's owning service (`workerEventOwnersOf`),
 *          which the inbox takes as the verified producer when the relay's stamp agrees. Then
 *          `export default createWorkerService(wiring, {...})` with the Secrets Store refs, the version proof and the
 *          probe paths of `ir.workers`; keys each queue handler by its facts name, with `ir.workers.queuePrefix` before
 *          it when Runway's settings give a literal one (the runtime also finds a handler under the per-environment
 *          prefix Runway renders, `{environment}-` by default); re-exports each Durable Object class
 *          (`workerDurableObjectsOf`) so wrangler can bind it.
 * Boundary: pure. Every handler and binding name comes from the manifest and `ir.workers`/`ir.runwayConfig`: no literal
 *           a member writes. It imports `@stackra/app/worker`, never `@stackra/app/server`, and no `/node` entry: the
 *           Workers wiring lists a `/node` candidate only when its class lists `worker` in its `runtimes` (ADR 0542
 *           decision 5). On one expression the scheduler's tick and fires run first and the tasks after them in plan
 *           order, each a step of its own, so a failed tick never holds the relay or the sweep back, and a failed relay
 *           never holds the sweep back (`dispatchScheduled` throws once every step ran). A plan row the planner wrote
 *           with an unknown token is refused by `cronTriggerPlanOf`. Its header says `Runtime: worker`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 4 and 5); ADR 0295 (decision 8: runtime entries); ADR 0296 (Runway's
 *                     values); ADR 0511 (decision 11: the verified producer).
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { cronTriggerPlanOf } from "#core/functions/cron-trigger-plan-of.function";
import { emitRegistrations } from "#core/functions/emit-registrations.function";
import { emitRunwayConfig } from "#core/functions/emit-runway-config.function";
import { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";
import { emitWorkerRoutes } from "#core/functions/emit-worker-routes.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import { workerCronsOf } from "#core/functions/worker-crons-of.function";
import { workerDurableObjectsOf } from "#core/functions/worker-durable-objects-of.function";
import { workerEventOwnersOf } from "#core/functions/worker-event-owners-of.function";
import { workerQueuesOf } from "#core/functions/worker-queues-of.function";
import { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** One named minute task's import and the handler line the entry writes for a service and its manifest. */
interface CronTaskHandler {
  readonly from: string;
  readonly name: string;
  readonly line: (ir: MemberIR, manifest: StackraManifest) => string;
}

/** The import and handler line of each named minute task a Cron Trigger plan may list (`WORKER_CRON_TASKS`). */
const CRON_TASK_HANDLERS: Readonly<Record<string, CronTaskHandler>> = {
  relay: {
    from: "@stackra/outbox/worker",
    name: "relayOutbox",
    // The deployment identity, as the engine boot connects the relay: the producer every envelope names and the wire
    // names it may publish, so the relay dead-letters another service's event (STA-1792).
    line: (ir, manifest) =>
      `  relay: (container) => relayOutbox(container, { service: ${JSON.stringify(ir.member)}, publishes: ${JSON.stringify(integrationWireNames(manifest))} }),`,
  },
  sweep: {
    from: "@stackra/queue/worker",
    name: "publishDueJobs",
    line: () => "  sweep: (container) => publishDueJobs(container),",
  },
  workflows: {
    from: "@stackra/workflow",
    name: "tickWorkflows",
    line: () => "  workflows: (container, at) => tickWorkflows(container, at),",
  },
};

/** One plan entry as a TypeScript object literal, in the plan's own key order. */
function planEntryOf(entry: ReturnType<typeof cronTriggerPlanOf>[string]): string {
  return (
    [
      `{ tick: ${entry.tick}`,
      ...(entry.crons === false ? ["crons: false"] : []),
      `fire: ${JSON.stringify(entry.fire)}`,
      ...(entry.tasks === undefined ? [] : [`tasks: ${JSON.stringify(entry.tasks)}`]),
    ].join(", ") + " }"
  );
}

/**
 * The Workers entry of `ir`, or `undefined` without a Workers target.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param manifest - the manifest built from `ir`.
 * @throws TypeError when a cron row runs something no Workers handler runs (`cronTriggerPlanOf`: a planner bug).
 * @example
 * emitWorkerEntry(ir, manifest)?.path; // ".stackra/entry/worker.ts"
 */
export function emitWorkerEntry(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.workers === undefined || ir.layout !== "service") return undefined;
  const workers = ir.workers;
  const registrations = emitRegistrations(ir, manifest) !== undefined;
  const runway = emitRunwayConfig(ir) !== undefined;
  const boots = emitWorkerBoot(ir, manifest) !== undefined;
  const routed = emitWorkerRoutes(ir, manifest) !== undefined;
  const consumed = workerQueuesOf(ir, manifest).filter((queue) => queue.consume);
  // Each consumed event queue's owning service, which its consumer hands the inbox (STA-1792).
  const owners = workerEventOwnersOf(ir, manifest);
  // Runway deploys each queue as `<namePrefix><name>`, and `batch.queue` names it so: the handler map uses that name.
  const queuePrefix = workers.queuePrefix ?? "";
  const plan = cronTriggerPlanOf(workerCronsOf(ir, manifest));
  const hyperdrive = workerResourceBindingsOf(ir).some(({ row }) => row.facts === "database");
  const realtime = workerConfigValues(ir, "realtime.driver").includes("durable_object");
  const objects = workerDurableObjectsOf(ir);
  const scheduled = Object.keys(plan).length > 0;
  // The task names the plan lists, in `CRON_TASK_HANDLERS` order, each imported and handled once.
  const listed = new Set(Object.values(plan).flatMap((entry) => entry.tasks ?? []));
  const tasks = Object.keys(CRON_TASK_HANDLERS).filter((name) => listed.has(name));
  for (const name of listed)
    if (!(name in CRON_TASK_HANDLERS))
      throw new TypeError(
        `the Cron Trigger plan runs the task ${name}, which no Workers handler runs`,
      );

  const imports: string[] = [
    ...(registrations ? ['import "#stackra/registrations";'] : []),
    ...(boots ? ['import { boot } from "#stackra/boot.worker";'] : []),
    ...(runway ? ['import { runwayConfig } from "#stackra/runway-config";'] : []),
    'import { wiring } from "#stackra/wiring.worker";',
    'import { createWorkerService } from "@stackra/app/worker";',
    ...(hyperdrive ? ['import { hyperdriveInvocation } from "@stackra/database/worker";'] : []),
  ];
  // One import line per module: the event consumer and the relay share @stackra/outbox/worker, and so on.
  const named = new Map<string, string[]>();
  const want = (from: string, name: string): void => {
    const names = named.get(from) ?? [];
    if (!names.includes(name)) names.push(name);
    named.set(from, names);
  };
  if (consumed.some((queue) => queue.carries === "events"))
    want("@stackra/outbox/worker", "consumeEventBatch");
  if (consumed.some((queue) => queue.carries === "jobs"))
    want("@stackra/queue/worker", "consumeJobBatch");
  for (const name of tasks) {
    const handler = CRON_TASK_HANDLERS[name];
    if (handler !== undefined) want(handler.from, handler.name);
  }
  for (const [from, names] of named) imports.push(`import { ${names.join(", ")} } from "${from}";`);
  if (realtime) imports.push('import { routeRealtimeUpgrade } from "@stackra/realtime/worker";');
  if (scheduled)
    imports.push(
      `import { type CronTriggerPlan,${tasks.length > 0 ? " type CronTriggerTask," : ""} dispatchScheduled } from "@stackra/scheduler/worker";`,
    );
  if (routed) imports.push('import { routes } from "../worker/routes";');

  const planLines = scheduled
    ? [
        "",
        "/** What each Cron Trigger expression runs: the scheduler's tick, the cron actions it fires and its named tasks. */",
        "const CRON_PLAN: CronTriggerPlan = {",
        ...Object.entries(plan).map(
          ([cron, entry]) => `  ${JSON.stringify(cron)}: ${planEntryOf(entry)},`,
        ),
        "};",
        ...(tasks.length > 0
          ? [
              "",
              "/** The handler of each named task the plan lists; each runs as a step of its own after the scheduler. */",
              "const CRON_TASKS: Readonly<Record<string, CronTriggerTask>> = {",
              ...tasks.map((name) => CRON_TASK_HANDLERS[name]?.line(ir, manifest) ?? ""),
              "};",
            ]
          : []),
      ]
    : [];
  const dispatchArgs = tasks.length > 0 ? "CRON_PLAN, CRON_TASKS" : "CRON_PLAN";
  const cronLines = Object.keys(plan).map(
    (cron) =>
      `    ${JSON.stringify(cron)}: (controller, container) => dispatchScheduled(controller, container, ${dispatchArgs}),`,
  );
  const secrets = Object.entries(workers.secretsStore)
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array Object.entries built here; toSorted is ES2023 and the base lib is ES2022
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(
      ([name, binding]) =>
        `    { name: ${JSON.stringify(name)}, binding: ${JSON.stringify(binding)} },`,
    );

  const options = [
    `  routes: ${routed ? "routes" : "[]"},`,
    ...(consumed.length > 0
      ? [
          "  queues: {",
          ...consumed.map(
            (queue) =>
              `    ${JSON.stringify(`${queuePrefix}${queue.name}`)}: ${
                queue.carries === "jobs"
                  ? "consumeJobBatch"
                  : // the topic's owner, this service when no source names one (its own topic), as producerOf does
                    `(batch, container) => consumeEventBatch(batch, container, ${JSON.stringify(owners.get(queue.name) ?? ir.member)})`
              },`,
          ),
          "  },",
        ]
      : []),
    ...(cronLines.length > 0 ? ["  crons: {", ...cronLines, "  },"] : []),
    ...(hyperdrive ? ["  scopes: [hyperdriveInvocation],"] : []),
    ...(boots ? ["  boot,"] : []),
    ...(realtime ? ["  upgrade: routeRealtimeUpgrade,"] : []),
    ...(secrets.length > 0 ? ["  secrets: [", ...secrets, "  ],"] : []),
    `  version: { binding: ${JSON.stringify(workers.version.binding)}, header: ${JSON.stringify(workers.version.header)}, route: ${JSON.stringify(workers.version.route)} },`,
    `  probes: { health: ${JSON.stringify(workers.probes.health)}, ready: ${JSON.stringify(workers.probes.ready)} },`,
    ...(runway ? ["  runway: runwayConfig,"] : []),
  ];

  // One export line per module, each class once, so wrangler finds every Durable Object class it binds.
  const byModule = new Map<string, string[]>();
  for (const { className, from } of objects) {
    const names = byModule.get(from) ?? [];
    if (!names.includes(className)) names.push(className);
    byModule.set(from, names);
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array spread here; toSorted is ES2023 and the base lib is ES2022
  const reexports = [...byModule.entries()].sort(([left], [right]) => (left < right ? -1 : 1));

  const header = generatedHeader({
    from: "stackra.manifest.json, #stackra/wiring.worker and the service's Runway settings for its Workers environments",
    purpose:
      `the Workers entry of ${ir.package}: the fetch, queue and scheduled handlers createWorkerService builds from ` +
      "the Workers wiring, the route table, the queue and cron handlers and the selected drivers' hooks.",
    boundary:
      "no logic; createWorkerService owns the boot once per isolate, the request containers, the invocation scopes, " +
      "the probes, the version proof and every error answer. Durable Object classes are re-exported for wrangler.",
    runtime: "worker",
  });
  return {
    path: WORKER_FILES.entry,
    content: [
      header,
      ...imports,
      ...planLines,
      "",
      "/** The Workers service: the module's default export is what the runtime calls. */",
      "export default createWorkerService(wiring, {",
      ...options,
      "});",
      ...(reexports.length > 0
        ? [
            "",
            "// The Durable Object classes the selected drivers bind (wrangler `durable_objects`).",
            ...reexports.map(([from, names]) => `export { ${names.join(", ")} } from "${from}";`),
          ]
        : []),
      "",
    ].join("\n"),
  };
}
