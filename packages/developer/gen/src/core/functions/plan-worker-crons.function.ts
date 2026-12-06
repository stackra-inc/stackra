/**
 * Stackra file contract:
 * Purpose: `planWorkerCrons`, the Cron Trigger plan of a Workers service with what decided it: the rows
 *          `workerCronsOf` answers, how many triggers `triggers` mode wanted, whether the plan fell back to `tick` mode
 *          because that passed `scheduler.workers.maxTriggers`, and the settings problems; `checkWorkerCrons` warns
 *          from the same plan, so the rows and the warning can never disagree.
 * Boundary: pure; reads `cronJobsOf(ir, manifest)` (the cron actions, then the stored schedules' tick), the manifest's
 *           `job.cron.timeZone` of each action (absent or `UTC` today: `JobCron` is UTC), the packages the service
 *           runs (for the `WORKER_CRON_TASKS`) and `workerCronSettingsOf(ir)`. Empty for a member with no Workers
 *           target. Each row's `runs` is its tokens joined by one space, in order: `tick` (every cron action and stored
 *           schedule) or `schedules` (stored schedules only, `tick` with `crons: false`), then each `fire:<key>`, then
 *           each task name. Expressions are Cron Trigger expressions (`cloudflareCronOf`: single-spaced, the day of
 *           the week by name, since Cloudflare counts 1 as Sunday where the scheduler counts 1 as Monday) and unique,
 *           one row each, the minute row first, then the action expressions in manifest order. An action no Cron
 *           Trigger can say exactly (both day fields restricted) stays with the minute tick, as a zoned one does.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 4 and 6).
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_CRON_TASKS } from "#core/constants/worker-cron-tasks.constant";
import { cloudflareCronOf } from "#core/functions/cloudflare-cron-of.function";
import { cronJobsOf } from "#core/functions/cron-jobs-of.function";
import { workerCronSettingsOf } from "#core/functions/worker-cron-settings-of.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The time zones Cron Triggers fire in: a cron in any other cannot have a trigger of its own. */
const UTC = new Set(["UTC", "Etc/UTC", "GMT", "Etc/GMT"]);

/** The time zone the manifest gives cron action `key`, or `UTC` when it names none. */
function zoneOf(manifest: StackraManifest, key: string): string {
  for (const entry of (manifest.actions ?? []) as readonly Readonly<Record<string, unknown>>[]) {
    if (entry["key"] !== key) continue;
    const job = entry["job"] as { readonly cron?: { readonly timeZone?: unknown } } | undefined;
    const zone = job?.cron?.timeZone;
    return typeof zone === "string" && zone.length > 0 ? zone : "UTC";
  }
  return "UTC";
}

/** The rows of one minute trigger at `tickCron` running `tokens`, or none when there is nothing to run. */
const minuteRows = (tickCron: string, tokens: readonly string[]): WorkerBuildFacts["crons"] =>
  tokens.length === 0 ? [] : [{ cron: tickCron, runs: tokens.join(" ") }];

/**
 * The Cron Trigger plan of `ir`.
 *
 * @example
 * planWorkerCrons(ir, manifest).rows; // [{ cron: "* * * * *", runs: "tick relay" }]
 */
export function planWorkerCrons(
  ir: MemberIR,
  manifest: StackraManifest,
): {
  readonly rows: WorkerBuildFacts["crons"];
  readonly mode: "tick" | "triggers";
  readonly tickCron: string;
  readonly maxTriggers: number;
  readonly wanted: number;
  readonly fellBack: boolean;
  readonly problems: readonly string[];
} {
  const { mode, tickCron, maxTriggers, problems } = workerCronSettingsOf(ir);
  const none = {
    rows: [] as WorkerBuildFacts["crons"],
    mode,
    tickCron,
    maxTriggers,
    wanted: 0,
    fellBack: false,
    problems,
  };
  if (ir.workers === undefined || ir.layout !== "service") return none;
  const jobs = cronJobsOf(ir, manifest);
  const runs = (name: string): boolean =>
    (ir.packages ?? []).includes(name) ||
    ir.dependencies.some((dependency) => dependency.package === name);
  const tasks = WORKER_CRON_TASKS.filter((task) => runs(task.package)).map((task) => task.name);
  // The stored schedules' tick is in every service that schedules anything (`cronJobsOf`'s last row).
  const schedules = jobs.some((row) => row.key === undefined);
  const ticking = [...(schedules ? ["tick"] : []), ...tasks];
  if (mode === "tick")
    return { ...none, rows: minuteRows(tickCron, ticking), wanted: ticking.length > 0 ? 1 : 0 };

  // `triggers`: each UTC cron action fires from a trigger of its own, grouped by its Cron Trigger expression in
  // manifest order; a zoned action, or one no Cron Trigger can say exactly (`cloudflareCronOf`), stays with the minute
  // tick, which then evaluates the cron actions too.
  const groups = new Map<string, string[]>();
  let zoned = false;
  for (const row of jobs) {
    if (row.key === undefined) continue;
    const expression = UTC.has(zoneOf(manifest, row.key))
      ? cloudflareCronOf(row.schedule)
      : undefined;
    if (expression === undefined) {
      zoned = true;
      continue;
    }
    groups.set(expression, [...(groups.get(expression) ?? []), `fire:${row.key}`]);
  }
  const minute = [...(schedules || zoned ? [zoned ? "tick" : "schedules"] : []), ...tasks];
  const merged = groups.get(tickCron);
  const rows: { readonly cron: string; readonly runs: string }[] = [];
  // The minute row first; an action that fires every `tickCron` shares it (one trigger per expression).
  if (minute.length > 0 || merged !== undefined) {
    const head = minute.filter((token) => token === "tick" || token === "schedules");
    const tail = minute.filter((token) => token !== "tick" && token !== "schedules");
    rows.push({ cron: tickCron, runs: [...head, ...(merged ?? []), ...tail].join(" ") });
  }
  for (const [expression, fires] of groups)
    if (expression !== tickCron) rows.push({ cron: expression, runs: fires.join(" ") });
  if (rows.length <= maxTriggers) return { ...none, rows, wanted: rows.length };
  // Past the cap: one minute trigger that ticks every cron action and stored schedule, each in its own time zone.
  return { ...none, rows: minuteRows(tickCron, ticking), wanted: rows.length, fellBack: true };
}
