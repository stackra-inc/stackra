/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessScheduledOutcome`, what a Worker's `scheduled` handler did for one Cron Trigger a `worker`
 *          tier test ran: its outcome and whether it asked for no retry.
 * Boundary: a type only, a plain copy of what Miniflare reports.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */

/** What the Worker's `scheduled` handler did. */
export interface WorkerHarnessScheduledOutcome {
  /** `ok` when the handler returned; another outcome when it threw. */
  readonly outcome: string;
  /** Whether it asked for no retry. */
  readonly noRetry: boolean;
}
