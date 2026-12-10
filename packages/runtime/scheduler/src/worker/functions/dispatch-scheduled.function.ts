/**
 * Stackra file contract:
 * Purpose: `dispatchScheduled`, the `scheduled()` dispatch of a Workers service: looks the fired expression up in the
 *          `CronTriggerPlan` and runs, in this order, `SchedulerService.tick(at)` (every stored schedule due at the
 *          firing's scheduled minute, each in its own time zone, and every cron action unless the plan says
 *          `crons: false`), `SchedulerService.fire(key, at)` for each cron action the expression fires, and each named
 *          task the plan lists (`relay`, `workflows`) through the handler the entry hands it.
 * Boundary: `at` is the firing's `scheduledTime`, not the clock, so a late firing still runs the slot it was for.
 *           Overlapping firings are safe: `tick` holds the tick lock (`Locks`, config `locking.driver`: `postgres` or
 *           `durable_object` on Workers) and `fire` dedupes by `recordFire` (the same fire key and slot a tick
 *           records), because Cloudflare does not promise one invocation of a trigger at a time as the engine's
 *           CronJob does. Stored schedules stay in the `postgres` schedule store (Cron Triggers cannot be created at
 *           run time, so a schedule is never a trigger). An expression missing from the plan, or a task the entry
 *           binds no handler for, is reported (`ErrorReporter`, when bound) and skipped, never thrown, so a stray
 *           trigger cannot fail every minute. A step that throws is reported once, here, with its own error (never as
 *           one untyped aggregate), and does not stop the steps after it; once every step ran, its error is thrown (an
 *           `AggregateError` for more than one) so the runtime records a failed firing, and `createWorkerService`'s
 *           `scheduled` skips it as already reported (ADR 0232 amendment of 2026-12-09: the Workers cron double
 *           report). With no `ErrorReporter` bound nothing is marked, so the runtime layer reports instead.
 *           Each firing logs one `scheduler.cron_dispatched` line and records the `scheduler.cron.*` metrics when a
 *           `Logger` and `Metrics` are bound; neither carries a schedule's input. The scheduler names no task's
 *           package: the outbox and the workflow engine depend on this one, so the entry binds them. Structurally a
 *           `WorkerCronHandler` once bound to its plan and tasks.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decisions 4 and 5: the scheduler); ADR 0140 (reports); ADR
 *                     0232 (amendment of 2026-12-09: report once).
 */
import type { AnyClass, Container } from "@stackra/container";
import { Logger, Metrics } from "@stackra/contracts";
import { reportOnce } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";

import { SchedulerService } from "#core/services/scheduler.service";
import { CronTriggerTaskMissingError } from "#worker/errors/cron-trigger-task-missing.error";
import { CronTriggerUnplannedError } from "#worker/errors/cron-trigger-unplanned.error";
import type { CronTriggerController } from "#worker/types/cron-trigger-controller.type";
import type { CronTriggerPlan } from "#worker/types/cron-trigger-plan.type";
import type { CronTriggerTask } from "#worker/types/cron-trigger-task.type";

/** The log event of a dispatched firing. */
const DISPATCHED = "scheduler.cron_dispatched";

/** The log event of a firing whose expression the plan does not list. */
const UNPLANNED = "scheduler.cron_unplanned";

/** The log event of one step of a firing that threw. */
const STEP_FAILED = "scheduler.cron_step_failed";

/** The counter of firings, by expression and outcome (`ok`, `failed`, `unplanned`). */
const FIRINGS_METRIC = "scheduler.cron.firings";

/** The counter of jobs a firing pushed, by expression. */
const PUSHED_METRIC = "scheduler.cron.pushed";

/** The histogram of a firing's wall time in milliseconds, by expression. */
const DURATION_METRIC = "scheduler.cron.duration_ms";

/** The bound instance of `port` in `container`, or `undefined`. */
function optional<T extends object>(container: Container, port: AnyClass<T>): T | undefined {
  return container.has(port) ? container.get(port) : undefined;
}

/**
 * The firing's scheduled minute as a `Date`.
 *
 * @throws TypeError when the runtime handed no finite `scheduledTime`.
 */
function scheduledAt(controller: CronTriggerController): Date {
  if (!Number.isFinite(controller.scheduledTime))
    throw new TypeError(
      `the Cron Trigger ${controller.cron} fired with no scheduled time (${String(controller.scheduledTime)})`,
    );
  return new Date(controller.scheduledTime);
}

/**
 * Runs what `plan` says `controller.cron` runs, in `container` (the invocation's request container), at the firing's
 * scheduled time.
 *
 * @param controller - the firing: its expression and scheduled time.
 * @param container - the invocation's request container; it binds `SchedulerService` when the plan ticks or fires.
 * @param plan - what each expression runs, as gen wrote it into the entry.
 * @param tasks - the handler of each named task the plan may list (`relay`, `workflows`); none by default.
 * @throws the error of the one step that threw, or an `AggregateError` of every step that threw, once all ran.
 * @throws TypeError when the firing has no finite scheduled time.
 * @example
 * // .stackra/entry/worker.ts
 * const tasks = { relay: (container) => relayOutbox(container), workflows: tickWorkflows };
 * crons: { "* * * * *": (controller, container) => dispatchScheduled(controller, container, CRON_PLAN, tasks) }
 */
export async function dispatchScheduled(
  controller: CronTriggerController,
  container: Container,
  plan: CronTriggerPlan,
  tasks: Readonly<Record<string, CronTriggerTask>> = {},
): Promise<void> {
  const { cron } = controller;
  const logger = optional(container, Logger);
  const metrics = optional(container, Metrics);
  const reporter = optional(container, ErrorReporter);
  // `Object.hasOwn`, so an expression such as `constructor` never reads the prototype.
  const run = Object.hasOwn(plan, cron) ? plan[cron] : undefined;
  if (run === undefined) {
    reportOnce(reporter, CronTriggerUnplannedError.create({ cron }));
    logger?.warn(UNPLANNED, { cron });
    metrics?.counter(FIRINGS_METRIC, 1, { cron, outcome: "unplanned" });
    return;
  }
  const at = scheduledAt(controller);
  const started = Date.now();
  const failures: unknown[] = [];
  // Filled by the steps; an object, so what a step's closure writes is read back here.
  const tally: { pushed: number; ticked: boolean | undefined } = { pushed: 0, ticked: undefined };
  /**
   * Runs one step; a throw is reported once (the step is the boundary that carries on past it), logged and kept, so
   * the steps after it still run and the runtime layer that sees the rethrow skips the marked error.
   */
  const step = async (name: string, work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch (error) {
      failures.push(error);
      reportOnce(reporter, error);
      logger?.error(STEP_FAILED, { cron, step: name, cause: error });
    }
  };
  // Resolved once, and only when the plan needs it: a firing that runs tasks only binds no scheduler.
  const scheduler = run.tick || run.fire.length > 0 ? container.get(SchedulerService) : undefined;
  if (run.tick && scheduler !== undefined)
    await step("tick", async () => {
      const result = await scheduler.tick(at, run.crons === false ? { crons: false } : {});
      tally.ticked = result.ran;
      tally.pushed += result.pushed;
    });
  for (const key of run.fire)
    // oxlint-disable-next-line no-await-in-loop -- one action's slot after another, each in its owners' transactions
    await step(`fire:${key}`, async () => {
      tally.pushed += (await scheduler?.fire(key, at)) ?? 0;
    });
  for (const name of run.tasks ?? []) {
    const task = Object.hasOwn(tasks, name) ? tasks[name] : undefined;
    if (task === undefined) {
      reportOnce(reporter, CronTriggerTaskMissingError.create({ cron, task: name }));
      continue;
    }
    // oxlint-disable-next-line no-await-in-loop -- tasks run in the plan's order, after the scheduler's work
    await step(name, async () => {
      await task(container, at);
    });
  }
  const outcome = failures.length === 0 ? "ok" : "failed";
  metrics?.counter(FIRINGS_METRIC, 1, { cron, outcome });
  metrics?.counter(PUSHED_METRIC, tally.pushed, { cron });
  metrics?.histogram(DURATION_METRIC, Date.now() - started, { cron });
  logger?.info(DISPATCHED, {
    cron,
    at: at.toISOString(),
    pushed: tally.pushed,
    ...(tally.ticked === undefined ? {} : { ticked: tally.ticked }),
    fired: run.fire.length,
    tasks: run.tasks?.length ?? 0,
    failed: failures.length,
  });
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1)
    throw new AggregateError(
      failures,
      `${failures.length} steps of the Cron Trigger ${cron} failed`,
    );
}
