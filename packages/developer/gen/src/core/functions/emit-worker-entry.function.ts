/**
 * Stackra file contract:
 * Purpose: `emitWorkerEntry`, `.stackra/entry/worker.ts` of a Workers service: imports the registrations, the wiring
 *          narrowed to worker-loadable candidates (`#stackra/wiring.worker`), the route table, the Workers boot
 *          (`#stackra/boot.worker`), Runway's values, the queue handlers (`workerQueuesOf`: a consumed job queue runs
 *          `consumeJobBatch`, a consumed event queue `consumeEventBatch`), the cron handlers (`workerCronsOf`, grouped by
 *          expression into a const `CronTriggerPlan` that `dispatchScheduled` reads, with `relayOutbox` for a `relay`
 *          row) and the invocation scope and upgrade hook of the selected drivers (`hyperdriveInvocation` when a Workers
 *          environment selects `database.driver: hyperdrive`, `routeRealtimeUpgrade` for `realtime.driver:
 *          durable_object`), and `export default createWorkerService(wiring, {...})` with the Secrets Store refs, the
 *          version proof and the probe paths of `ir.workers`; keys each queue handler by the name Runway gives the
 *          queue (`ir.workers.queuePrefix` before the facts name), which is what a consumer's batch names; re-exports
 *          each Durable Object class
 *          (`workerDurableObjectsOf`) so wrangler can bind it.
 * Boundary: pure. Every handler and binding name comes from the manifest and `ir.workers`/`ir.runwayConfig`: no literal
 *           a member writes. It imports `@stackra/app/worker`, never `@stackra/app/server`, and no `/node` entry: the
 *           Workers wiring lists a `/node` candidate only when its class lists `worker` in its `runtimes` (ADR 0542
 *           decision 5). On one expression the scheduler runs first and the outbox relay after it, even when the
 *           scheduler throws, so a failed tick never holds events back. Its header says `Runtime: worker`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 4 and 5); ADR 0295 (decision 8: runtime entries); ADR 0296 (Runway's
 *                     values).
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { emitRegistrations } from "#core/functions/emit-registrations.function";
import { emitRunwayConfig } from "#core/functions/emit-runway-config.function";
import { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";
import { emitWorkerRoutes } from "#core/functions/emit-worker-routes.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import { workerCronsOf } from "#core/functions/worker-crons-of.function";
import { workerDurableObjectsOf } from "#core/functions/worker-durable-objects-of.function";
import { workerQueuesOf } from "#core/functions/worker-queues-of.function";
import { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** What one cron expression runs, gathered from its facts rows. */
interface CronPlanRow {
  tick: boolean;
  readonly fire: string[];
  relay: boolean;
}

/** The cron rows of `crons` gathered by expression, in first-seen order. */
function cronPlanOf(
  crons: readonly { readonly cron: string; readonly runs: string }[],
): Map<string, CronPlanRow> {
  const plan = new Map<string, CronPlanRow>();
  for (const { cron, runs } of crons) {
    const row = plan.get(cron) ?? { tick: false, fire: [], relay: false };
    if (runs === "tick") row.tick = true;
    else if (runs === "relay") row.relay = true;
    else if (runs.startsWith("fire:")) {
      const key = runs.slice("fire:".length);
      if (!row.fire.includes(key)) row.fire.push(key);
    } else
      throw new Error(
        `a Cron Trigger row of ${cron} runs "${runs}", which no Workers handler runs`,
      );
    plan.set(cron, row);
  }
  return plan;
}

/**
 * The Workers entry of `ir`, or `undefined` without a Workers target.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param manifest - the manifest built from `ir`.
 * @throws Error when a cron row runs something no Workers handler runs (a facts drift between lanes).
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
  // Runway deploys each queue as `<namePrefix><name>`, and `batch.queue` names it so: the handler map uses that name.
  const queuePrefix = workers.queuePrefix ?? "";
  const plan = cronPlanOf(workerCronsOf(ir, manifest));
  const hyperdrive = workerResourceBindingsOf(ir).some(({ row }) => row.facts === "database");
  const realtime = workerConfigValues(ir, "realtime.driver").includes("durable_object");
  const objects = workerDurableObjectsOf(ir);
  const scheduled = [...plan.values()].some((row) => row.tick || row.fire.length > 0);
  const relays = [...plan.values()].some((row) => row.relay);

  const imports: string[] = [
    ...(registrations ? ['import "#stackra/registrations";'] : []),
    ...(boots ? ['import { boot } from "#stackra/boot.worker";'] : []),
    ...(runway ? ['import { runwayConfig } from "#stackra/runway-config";'] : []),
    'import { wiring } from "#stackra/wiring.worker";',
    'import { createWorkerService } from "@stackra/app/worker";',
    ...(hyperdrive ? ['import { hyperdriveInvocation } from "@stackra/database/worker";'] : []),
  ];
  const outboxNames = [
    ...(consumed.some((queue) => queue.carries === "events") ? ["consumeEventBatch"] : []),
    ...(relays ? ["relayOutbox"] : []),
  ];
  if (outboxNames.length > 0)
    imports.push(`import { ${outboxNames.join(", ")} } from "@stackra/outbox/worker";`);
  if (consumed.some((queue) => queue.carries === "jobs"))
    imports.push('import { consumeJobBatch } from "@stackra/queue/worker";');
  if (realtime) imports.push('import { routeRealtimeUpgrade } from "@stackra/realtime/worker";');
  if (scheduled)
    imports.push(
      'import { type CronTriggerPlan, dispatchScheduled } from "@stackra/scheduler/worker";',
    );
  if (routed) imports.push('import { routes } from "../worker/routes";');

  const planLines = scheduled
    ? [
        "",
        "/** What each Cron Trigger expression runs: the scheduler's tick and the cron actions it fires. */",
        "const CRON_PLAN: CronTriggerPlan = {",
        ...[...plan]
          .filter(([, row]) => row.tick || row.fire.length > 0)
          .map(
            ([cron, row]) =>
              `  ${JSON.stringify(cron)}: { tick: ${row.tick}, fire: ${JSON.stringify(row.fire)} },`,
          ),
        "};",
      ]
    : [];
  const cronLines = [...plan].map(([cron, row]) => {
    const dispatches = row.tick || row.fire.length > 0;
    if (dispatches && row.relay)
      return [
        `    ${JSON.stringify(cron)}: async (controller, container) => {`,
        "      try {",
        "        await dispatchScheduled(controller, container, CRON_PLAN);",
        "      } finally {",
        "        // the relay runs even when the tick failed, so events are never held back by it",
        "        await relayOutbox(container);",
        "      }",
        "    },",
      ].join("\n");
    if (dispatches)
      return `    ${JSON.stringify(cron)}: (controller, container) => dispatchScheduled(controller, container, CRON_PLAN),`;
    return `    ${JSON.stringify(cron)}: async (_controller, container) => {\n      await relayOutbox(container);\n    },`;
  });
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
              `    ${JSON.stringify(`${queuePrefix}${queue.name}`)}: ${queue.carries === "jobs" ? "consumeJobBatch" : "consumeEventBatch"},`,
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
