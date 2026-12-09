/**
 * Stackra file contract:
 * Purpose: `IN_PROCESS_QUEUE_WORKER`, the in-process queue worker's switch and pause (STA-3273, round 4): the
 *          environment variable a self-hosted target sets (`STACKRA_QUEUE_WORKER`), the value that starts the worker
 *          (`in-process`), and how long a queue's loop waits before it starts again after a failure, and after
 *          work that returned with no error.
 * Boundary: data only; `startInProcessQueueWorker` reads it. Runway's Compose target sets the variable on the app
 *           service; a managed cloud never does, so there the broker subscriptions or a worker deployment run jobs.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 6: the worker runs each job through the pipeline); the 2026-12-04 loop 1
 *                     plan, step 10, item A3; STA-3273.
 */

/** The in-process queue worker's switch and its restart and idle pauses. */
export const IN_PROCESS_QUEUE_WORKER = Object.freeze({
  /** The environment variable a self-hosted target sets. */
  variable: "STACKRA_QUEUE_WORKER",
  /** The value that starts the worker. */
  value: "in-process",
  /** How long a queue's loop waits before it works the queue again after the work failed, in milliseconds. */
  restartMs: 5000,
  /**
   * How long a queue's loop waits before it works the queue again after the work returned with no error (for example
   * at once, when its queue is missing), in milliseconds, so the loop never spins a CPU (review LOW, round 3b).
   */
  idleMs: 1000,
});
