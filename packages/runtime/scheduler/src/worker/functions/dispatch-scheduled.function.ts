/**
 * Stackra file contract:
 * Purpose: `dispatchScheduled`, the `scheduled()` dispatch of a Workers service: looks the fired expression up in the
 *          `CronTriggerPlan` and runs `SchedulerService.tick(at)` (every cron action and stored schedule due at the
 *          firing's scheduled minute, each in its own time zone) and/or `SchedulerService.fire(key)` for each cron
 *          action the expression fires.
 * Boundary: `at` is the firing's `scheduledTime`, not the clock, so a late firing still runs the slot it was for.
 *           Overlapping firings are safe: `tick` holds the tick lock (`Locks`, config `locking.driver`: `postgres` or
 *           `durable_object` on Workers) and `fire` dedupes by `recordFire`, because Cloudflare does not promise one
 *           invocation of a trigger at a time as the engine's CronJob does. Stored schedules stay in the `postgres`
 *           schedule store (Cron Triggers cannot be created at run time, so a tenant's schedule is never a trigger). An
 *           expression missing from the plan is reported and ignored. Structurally a `WorkerCronHandler` once bound to
 *           its plan.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0149 (the scheduler).
 */
import type { Container } from "@stackra/container";

import type { CronTriggerController } from "#worker/types/cron-trigger-controller.type";
import type { CronTriggerPlan } from "#worker/types/cron-trigger-plan.type";

/**
 * Runs what `plan` says `controller.cron` runs, in `container` (the invocation's request container).
 *
 * @throws Error always, until lane `scheduler` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * crons: { "* * * * *": (controller, container) => dispatchScheduled(controller, container, CRON_PLAN) }
 */
export function dispatchScheduled(
  _controller: CronTriggerController,
  _container: Container,
  _plan: CronTriggerPlan,
): Promise<void> {
  throw new Error("not implemented in contract: dispatchScheduled (STA-3397, lane scheduler)");
}
