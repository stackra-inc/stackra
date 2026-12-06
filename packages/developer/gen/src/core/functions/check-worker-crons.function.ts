/**
 * Stackra file contract:
 * Purpose: `checkWorkerCrons`, the warnings of a Workers service's Cron Trigger plan: `worker_cron_triggers_capped`
 *          when `triggers` mode would take more triggers than `scheduler.workers.maxTriggers` and the plan fell back to
 *          the one `tick` trigger, and `worker_cron_settings_invalid` when the Workers environments set
 *          `scheduler.workers` fields to different or invalid values and gen used the defaults.
 * Boundary: pure; reads the same plan as `workerCronsOf` (`planWorkerCrons`), so a warning always matches the rows
 *           written. Warnings only: the fallback still runs every cron and schedule, so nothing is refused. Empty for a
 *           member with no Workers target.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); STA-340 (warnings print and never block).
 */
import type { StackraManifest } from "@stackra/contracts";

import { planWorkerCrons } from "#core/functions/plan-worker-crons.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** Where the settings live: Runway's per-environment config of the service. */
const FILE = "runway.yaml";

/**
 * The Cron Trigger warnings of `ir`.
 *
 * @example
 * checkWorkerCrons(ir, manifest).map((warning) => warning.code); // ["worker_cron_triggers_capped"]
 */
export function checkWorkerCrons(ir: MemberIR, manifest: StackraManifest): GenError[] {
  if (ir.workers === undefined || ir.layout !== "service") return [];
  const plan = planWorkerCrons(ir, manifest);
  const warnings: GenError[] = plan.problems.map((problem): GenError => ({
    code: "worker_cron_settings_invalid",
    file: FILE,
    line: 0,
    column: 0,
    subject: ir.package,
    message: `${problem}, so ${ir.package} plans its Cron Triggers with the default`,
    fix: "Set config.scheduler.workers to one valid value for every environment that sends the service to Workers",
    severity: "warning",
  }));
  if (plan.fellBack)
    warnings.push({
      code: "worker_cron_triggers_capped",
      file: FILE,
      line: 0,
      column: 0,
      subject: ir.package,
      message:
        `${ir.package} needs ${plan.wanted} Cron Triggers in triggers mode, more than scheduler.workers.maxTriggers ` +
        `(${plan.maxTriggers}), so it runs one ${plan.tickCron} trigger that ticks every cron action and schedule`,
      fix:
        "Raise config.scheduler.workers.maxTriggers (Cloudflare counts triggers per account: 5 on Free, 250 on " +
        "Paid), or set config.scheduler.workers.mode to tick",
      severity: "warning",
    });
  return warnings;
}
