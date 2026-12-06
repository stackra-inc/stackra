/**
 * Stackra file contract:
 * Purpose: `WorkerScheduledController`, what a Worker's `scheduled()` handler receives for one Cron Trigger firing:
 *          the cron expression that fired and the time it was scheduled for.
 * Boundary: a type only, structurally the runtime's own `ScheduledController`, so this package needs no Workers type
 *           package. Cron Triggers fire in UTC.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: schedules on Cron Triggers); ADR 0297.
 */

/** One Cron Trigger firing. */
export interface WorkerScheduledController {
  /** The cron expression that fired, exactly as wrangler `triggers.crons` lists it (`* * * * *`). */
  readonly cron: string;

  /** The time the firing was scheduled for, in epoch milliseconds (UTC). */
  readonly scheduledTime: number;

  /** Tells the runtime not to retry this firing when the handler throws. */
  readonly noRetry: () => void;
}
