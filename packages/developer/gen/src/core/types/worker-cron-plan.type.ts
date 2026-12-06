/**
 * Stackra file contract:
 * Purpose: `WorkerCronPlan`, what each Cron Trigger expression of a Workers service runs, as `cronTriggerPlanOf` builds
 *          it from `workerCronsOf`'s rows and the generated entry embeds for @stackra/scheduler/worker
 *          `dispatchScheduled`: whether it ticks (and whether that tick evaluates the cron actions), the cron action
 *          keys it fires, and the named minute tasks it runs.
 * Boundary: a type only, structurally @stackra/scheduler/worker's `CronTriggerPlan` (gen cannot import the scheduler,
 *           which depends on gen; a scheduler type test holds the two assignable).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4).
 */

/** What each Cron Trigger expression runs, by expression. */
export type WorkerCronPlan = Readonly<
  Record<
    string,
    {
      /** Whether the firing ticks the scheduler. */
      readonly tick: boolean;
      /** `false` when that tick leaves the cron actions to their own triggers; absent means `true`. */
      readonly crons?: boolean;
      /** The cron action keys whose slot the firing fires. */
      readonly fire: readonly string[];
      /** The named minute tasks the firing runs (`relay`, `workflows`); absent when none. */
      readonly tasks?: readonly string[];
    }
  >
>;
