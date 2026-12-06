/**
 * Stackra file contract:
 * Purpose: `workerCronsOf`, the Cron Triggers of a Workers service from `cronJobsOf(ir, manifest)` and the
 *          `scheduler.workers` settings (`ir.workers.cronMode` under Runway's `config.scheduler.workers`): in `tick`
 *          mode one `tickCron` trigger that runs `tick` (every cron action and every stored schedule, each in its own
 *          time zone); in `triggers` mode one trigger per UTC cron action expression (`fire:<key>`, identical
 *          expressions grouped) plus the `tickCron` trigger for stored schedules (`schedules`) and any action with
 *          another time zone (`tick`). The minute trigger also runs each named task whose package the service runs
 *          (`relay` for @stackra/outbox, `workflows` for @stackra/workflow). Past `scheduler.workers.maxTriggers`
 *          triggers, `triggers` mode falls back to the one `tick` trigger, and `checkWorkerCrons` warns.
 * Boundary: pure; the rows of `planWorkerCrons`, where every rule is. Cron Triggers fire in UTC; an expression is
 *           written as its Cron Trigger form (`cloudflareCronOf`: single-spaced, the day of the week by name, because
 *           Cloudflare counts 1 as Sunday), and the runtime hands the same string back to the dispatch. Each
 *           row's `runs` is its tokens joined by one space (`tick relay workflows`, `fire:a@1 fire:b@1`), which
 *           `cronTriggerPlanOf` turns into the plan the entry embeds. Empty without a Workers target.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4).
 */
import type { StackraManifest } from "@stackra/contracts";

import { planWorkerCrons } from "#core/functions/plan-worker-crons.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The Cron Triggers of `ir`.
 *
 * @example
 * workerCronsOf(billingIr, manifest); // [{ cron: "* * * * *", runs: "tick relay" }]
 */
export function workerCronsOf(ir: MemberIR, manifest: StackraManifest): WorkerBuildFacts["crons"] {
  return planWorkerCrons(ir, manifest).rows;
}
