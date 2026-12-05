/**
 * Stackra file contract:
 * Purpose: `InProcessQueueWorkerOptions`, what `startInProcessQueueWorker` takes (STA-3273, round 4): the queues to
 *          work, the work of one queue until a signal aborts (gen's `queues.ts` passes `QueueWorkerService.work`), and
 *          optionally the environment, the wait and the error reporter a test replaces.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 6); the 2026-12-04 loop 1 plan, step 10, item A3; STA-3273.
 */

/** The in-process queue worker's options. */
export type InProcessQueueWorkerOptions = {
  /** The queues to work, one loop each (`["default"]` for a service whose jobs all use the default queue). */
  readonly queues: readonly string[];
  /** Works `queue` until `signal` aborts; resolves when it stops, rejects when the store fails. */
  readonly work: (queue: string, signal: AbortSignal) => Promise<unknown>;
  /** The environment the switch is read from; the process environment when absent. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Waits `milliseconds`, or less when `signal` aborts; a real timer when absent. */
  readonly wait?: (milliseconds: number, signal: AbortSignal) => Promise<void>;
  /** Called with each failed run of a queue's work; the loop starts again. Writes to standard error when absent. */
  readonly onError?: (error: unknown) => void;
};
