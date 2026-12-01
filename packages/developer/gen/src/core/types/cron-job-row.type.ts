/**
 * Stackra file contract:
 * Purpose: `CronJobRow`, one Encore CronJob of a service as `cronJobsOf` lists it: its subject (the locked action key,
 *          or `scheduler-schedules` for the stored schedules' tick), the key it fires, its class and its schedule.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6); STA-2933.
 */

/** One CronJob of a service. */
export interface CronJobRow {
  /** The locked action key, or `scheduler-schedules` for the tick. */
  readonly subject: string;
  /** The action key it fires; absent for the tick. */
  readonly key?: string;
  /** The declaring action class; absent for the tick. */
  readonly class?: string;
  /** The UTC cron schedule. */
  readonly schedule: string;
}
