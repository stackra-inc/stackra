/**
 * Stackra file contract:
 * Purpose: `CronTriggerPlan`, what each Cron Trigger expression of a Workers service runs, as gen writes it into the
 *          entry from `workerCronsOf`: `tick` (every cron action and stored schedule due in the minute), `fire` with a
 *          cron action key (that action's current UTC slot), or both.
 * Boundary: a type only. Built at gen time from the manifest's cron actions and `scheduler.workers.mode`; nothing here
 *           is written by hand.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** What each Cron Trigger expression runs, by expression. */
export type CronTriggerPlan = Readonly<
  Record<string, { readonly tick: boolean; readonly fire: readonly string[] }>
>;
