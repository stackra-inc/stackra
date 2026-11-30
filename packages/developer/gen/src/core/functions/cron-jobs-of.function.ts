/**
 * Stackra file contract:
 * Purpose: `cronJobsOf`, the Encore CronJobs of a service: one per action whose `job` has a `cron` (its locked key as
 *          subject, its schedule, its class) and the stored schedules' minute tick (`scheduler-schedules`), which every
 *          service with a cron action or `@stackra/scheduler` runs.
 * Boundary: pure; reads the manifest's actions, the hosted packages' included, in manifest order. Empty for a member
 *           that is not a service, or that schedules nothing. The one list `emitEncoreCronJobs` writes and
 *           `encoreResourcesOf` locks.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6); ADR 0266 (decision 4.6); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";

import type { CronJobRow } from "#core/types/cron-job-row.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The subject (and default id) of the stored schedules' minute tick, as `encoreCronJobs()` names it. */
const SCHEDULES = "scheduler-schedules";

/**
 * The CronJobs of a service, the tick last.
 *
 * @example
 * cronJobsOf(billingIr, manifest).map((row) => row.subject); // ["billing.invoice.send_reminders@1", "scheduler-schedules"]
 */
export function cronJobsOf(ir: MemberIR, manifest: StackraManifest): CronJobRow[] {
  if (ir.layout !== "service") return [];
  const rows: CronJobRow[] = [];
  for (const entry of (manifest.actions ?? []) as readonly Readonly<Record<string, unknown>>[]) {
    const job = entry["job"] as { readonly cron?: { readonly schedule?: unknown } } | undefined;
    const schedule = job?.cron?.schedule;
    if (entry["kind"] === "action" && typeof schedule === "string")
      rows.push({
        subject: String(entry["key"]),
        key: String(entry["key"]),
        class: String(entry["class"]),
        schedule,
      });
  }
  const scheduler =
    (ir.packages ?? []).includes("@stackra/scheduler") ||
    ir.dependencies.some((dependency) => dependency.package === "@stackra/scheduler");
  if (rows.length === 0 && !scheduler) return [];
  return [...rows, { subject: SCHEDULES, schedule: "* * * * *" }];
}
