/**
 * Stackra file contract:
 * Purpose: `TickOptions`, what one `SchedulerService.tick` evaluates: every cron of an action and every stored
 *          schedule (the default, the on-prem timer), or the stored schedules only (SaaS, where each cron of an action
 *          has its own Encore CronJob that calls `fire`).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6: Encore CronJob in SaaS, a timer on-prem).
 */

/** The parts of a tick. */
export interface TickOptions {
  /**
   * Which crons of actions the tick evaluates: all registered ones (`true`, the default), none (`false`), or only the
   * keys listed. A member's in-process tick lists its own cron keys: one process can host several members, each with
   * its own store and lock, and the action registry is process-wide, so ticking all of them from every member would
   * push each cron once per member (re-review R-H1).
   */
  readonly crons?: boolean | readonly string[];
}
