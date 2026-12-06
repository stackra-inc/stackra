/**
 * Stackra file contract:
 * Purpose: `CronTriggerController`, a Cron Trigger firing as @stackra/scheduler reads it: the expression that fired and
 *          the time it was scheduled for.
 * Boundary: a type only, structurally the runtime's own `ScheduledController` and the same shape as @stackra/app's
 *           `WorkerScheduledController`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** One Cron Trigger firing. */
export interface CronTriggerController {
  /** The cron expression that fired. */
  readonly cron: string;

  /** The time the firing was scheduled for, in epoch milliseconds (UTC). */
  readonly scheduledTime: number;
}
