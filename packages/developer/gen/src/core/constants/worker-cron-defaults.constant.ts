/**
 * Stackra file contract:
 * Purpose: `WORKER_CRON_DEFAULTS`, the defaults of @stackra/scheduler's `scheduler.workers` config block as gen reads
 *          it for a Workers service: `tick` mode, the every-minute trigger, and at most 5 Cron Triggers for one Worker.
 * Boundary: data only. Gen cannot import @stackra/scheduler (that package depends on gen), so this mirrors its shipped
 *           `SchedulerConfig$` defaults; a scheduler test holds the two equal. Runway's `config.scheduler.workers` of
 *           each Workers environment wins over every field (ADR 0296: the last layer). Cloudflare counts Cron Triggers
 *           per account (5 on Free, 250 on Paid, no separate per-Worker cap), so the default fits a Free account.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0296 (runway config is the last layer).
 */

/** The `scheduler.workers` defaults. */
export const WORKER_CRON_DEFAULTS = {
  /** One minute Cron Trigger that runs the scheduler's tick, rather than one trigger per schedule. */
  mode: "tick",
  /** The tick's cron expression: every minute. */
  tickCron: "* * * * *",
  /** The most Cron Triggers `triggers` mode may declare before the plan falls back to the tick. */
  maxTriggers: 5,
} as const satisfies {
  readonly mode: "tick" | "triggers";
  readonly tickCron: string;
  readonly maxTriggers: number;
};
