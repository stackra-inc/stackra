/**
 * Stackra file contract:
 * Purpose: `CronTriggerPlan`, what each Cron Trigger expression of a Workers service runs, as gen writes it into the
 *          entry from `workerCronsOf` (through gen's `cronTriggerPlanOf`): `tick` (every stored schedule due in the
 *          minute, each in its own time zone, and every cron action too unless `crons` is `false`), `fire` with cron
 *          action keys (each action's UTC slot), and `tasks`, named minute work beside the scheduler (`relay`, the
 *          outbox relay pass; `workflows`, the native workflow runner's tick) that the entry hands handlers for.
 * Boundary: a type only. Built at gen time from the manifest's cron actions and `scheduler.workers` (mode, minute
 *           expression, trigger cap); nothing here is written by hand. Gen cannot import this package (this package
 *           depends on gen), so gen's `WorkerCronPlan` is the same shape, checked by a type test. `crons` and `tasks`
 *           are optional, so a plan with neither reads as `tick` with the crons and no task.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** What each Cron Trigger expression runs, by expression. */
export type CronTriggerPlan = Readonly<
  Record<
    string,
    {
      /** Whether the firing ticks the scheduler at its scheduled minute. */
      readonly tick: boolean;
      /**
       * Whether that tick evaluates the cron actions too; `true` when absent. `triggers` mode writes `false`, because
       * each UTC cron action has its own trigger that fires it.
       */
      readonly crons?: boolean;
      /** The locked keys of the cron actions whose slot this firing fires, in order. */
      readonly fire: readonly string[];
      /** The named tasks this firing runs after the scheduler's work (`relay`, `workflows`), in order. */
      readonly tasks?: readonly string[];
    }
  >
>;
