/**
 * Stackra file contract:
 * Purpose: `emitEncoreCronJobs`, a service's Encore CronJobs (`stackra-encore/<member>/cron.ts`): the rows
 *          `encoreCronJobs()` of @stackra/scheduler gives at run time, written statically as Encore requires: one
 *          CronJob per action whose `job` has a `cron` (its own schedule, its endpoint calling `SchedulerService.fire`
 *          with the locked key) and one every minute that ticks the stored per-scope schedules
 *          (`tick(undefined, { crons: false })`). Every derived id is named after the member
 *          (`defaultEncoreName`: `memberCronJobId`, `schedulesCronJobId`): a CronJob id is unique across an Encore
 *          app that may hold several members, and two members that host one package run the same cron keys
 *          (STA-2932). It ends with the self-hosted trigger: `startInProcessScheduler` with a tick that runs
 *          `SchedulerService.tick(undefined, { crons: [this member's cron keys] })` (its own cron actions and its stored
 *          schedules, never another member's, re-review R-H1) through the app's handlers. It starts
 *          only when the environment sets `STACKRA_SCHEDULER=in-process` (Runway's Compose target), where no engine
 *          CronJob fires; every replica runs it and the tick's lock lets one through per minute (STA-3273). Like the
 *          CronJobs, its tick runs outside the load-shedding bulkhead (`{ shed: false }`, STA-1467).
 * Boundary: pure; reads the manifest's actions, the hosted packages' included (`cronJobsOf`); each CronJob id is
 *           `encoreNameOf`'s, so an id the manifest locks or adopts is the one Encore gets (STA-2933). Written only for a service that has a
 *           cron action or runs `@stackra/scheduler`. Each endpoint is internal (`expose: false`) and reaches the
 *           member through `app.handlers.run`, so a drain waits for it, with `{ shed: false }`: Encore never retries
 *           a failed CronJob invocation and `fire` moves no watermark, so a run the load-shedding bulkhead turned away
 *           would be lost (STA-1467). Encore runs one invocation of a CronJob at a time, so `fire` takes no lock.
 *           This is the one place outside the Encore target that names `encore.dev`.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6); ADR 0266 (decision 4.6: the Encore CronJob in SaaS); ADR 0091 and
 *                     0124 (Encore is generated); ADR 0295 (decision 8: the adapters reach the member through
 *                     `handlers`); STA-1467 (cron runs skip load shedding); the 2026-12-04 loop 1 plan, step 10,
 *                     item A3 (the service's own timer).
 */
import type { StackraManifest } from "@stackra/contracts";
import { camelCase, cronJobId } from "@stackra/support";

import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { cronJobsOf } from "#core/functions/cron-jobs-of.function";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The CronJobs file of a service, or undefined when it schedules nothing.
 *
 * @example
 * emitEncoreCronJobs(ir, manifest)?.path; // "stackra-encore/billing/cron.ts"
 */
export function emitEncoreCronJobs(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  const rows = cronJobsOf(ir, manifest);
  if (rows.length === 0) return undefined;

  // The endpoint is named from the action key's `cronJobId`, so neither adopting a CronJob id (STA-2933) nor naming it
  // after the member (STA-2932) renames the endpoint; an endpoint name is unique within its service only.
  const jobs = rows.map((row) => ({
    id: encoreNameOf(manifest, "cron", row.subject),
    endpoint: camelCase(cronJobId(row.subject).replaceAll("-", "_")),
    title: row.key ?? "Stored per-scope schedules",
    schedule: row.schedule,
    call:
      row.key === undefined
        ? "container.get(SchedulerService).tick(undefined, { crons: false })"
        : `container.get(SchedulerService).fire(${JSON.stringify(row.key)})`,
  }));
  const body = jobs.flatMap(({ id, endpoint, title, schedule, call }) => [
    `/** Runs ${title} on its schedule. */`,
    `export const ${endpoint} = api({ expose: false }, async (): Promise<void> => {`,
    "  await app.handlers.run(",
    "    async (container) => {",
    `      await ${call};`,
    "    },",
    "    // Never shed: Encore does not retry a failed CronJob invocation, so a run turned away would be lost.",
    "    { shed: false },",
    "  );",
    "});",
    "",
    `export const ${endpoint}Job = new CronJob(${JSON.stringify(id)}, {`,
    `  title: ${JSON.stringify(title)},`,
    `  schedule: ${JSON.stringify(schedule)},`,
    `  endpoint: ${endpoint},`,
    "});",
    "",
  ]);
  // Only this member's own cron keys: one process may host several members, each with its own store and lock.
  const keys = rows.flatMap((row) => (row.key === undefined ? [] : [row.key]));
  const inProcess = [
    "// The self-hosted trigger: with STACKRA_SCHEDULER=in-process (Runway's Compose target) no CronJob above fires,",
    "// so the service's own timer ticks this member's cron actions and its stored schedules once a minute. Every",
    "// replica runs it; SchedulerService.tick lets one runner through and records each fire, so a run is pushed once.",
    "// It names this member's cron keys: other members in the same process tick their own, in their own store.",
    "// A process that does not host this member (STACKRA_HOSTED_SERVICES) starts no timer for it.",
    "if (app.hosted !== false)",
    "  startInProcessScheduler({",
    "    tick: () =>",
    "      app.handlers.run(",
    "        async (container) => {",
    `          await container.get(SchedulerService).tick(undefined, { crons: ${JSON.stringify(keys)} });`,
    "        },",
    "        // Never shed, as the CronJobs above: a minute's tick turned away would be a run lost (STA-1467).",
    "        { shed: false },",
    "      ),",
    "  });",
    "",
  ];
  const header = generatedHeader({
    from: "stackra.manifest.json (the actions whose job has a cron)",
    purpose: `the Encore CronJobs of ${ir.package}: one per cron action and the stored schedules' minute tick.`,
    boundary:
      "every endpoint is internal and runs through the server app's handlers; the schedules are UTC, as the cron " +
      "option writes them.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/cron.ts`,
    content: [
      header,
      ...encoreSetupImports(ir),
      'import { SchedulerService, startInProcessScheduler } from "@stackra/scheduler";',
      'import { api } from "encore.dev/api";',
      'import { CronJob } from "encore.dev/cron";',
      "",
      ENCORE_APP_IMPORT,
      "",
      ...body,
      ...inProcess,
    ]
      .join("\n")
      .replace(/\n+$/, "\n"),
  };
}
