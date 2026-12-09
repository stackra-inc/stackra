/**
 * Stackra file contract:
 * Purpose: `InProcessSchedulerOptions`, what `startInProcessScheduler` needs: the tick to run each minute (gen's wiring
 *          passes `SchedulerService.tick` run through the app's handlers), and, for tests and hosts, the environment it
 *          reads the switch from, the clock, the wait, and where a failed tick is reported.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 4); the 2026-12-04 loop 1 plan, step 10, item A3.
 */

/** The options of the in-process scheduler. */
export type InProcessSchedulerOptions = {
  /** One tick: every cron and stored schedule due now; `SchedulerService.tick` lets one runner through. */
  readonly tick: () => Promise<unknown>;
  /** The environment the switch is read from; the process environment when absent. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Reads now, in milliseconds since the epoch; `Date.now` when absent. */
  readonly now?: () => number;
  /** Waits `milliseconds`, or less when `signal` aborts; a real timer when absent. */
  readonly wait?: (milliseconds: number, signal: AbortSignal) => Promise<void>;
  /** Called with each failed tick; the timer keeps going. Writes to standard error when absent. */
  readonly onError?: (error: unknown) => void;
};
