/**
 * Stackra file contract:
 * Purpose: `InProcessQueueWorker`, what `startInProcessQueueWorker` answers (STA-3273, round 4): whether the switch
 *          was on, the promise of every queue's loop, and `stop`.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 6); the 2026-12-04 loop 1 plan, step 10, item A3; STA-3273.
 */

/** A started (or not started) in-process queue worker. */
export type InProcessQueueWorker = {
  /** Whether the switch was on, so the loops run. */
  readonly started: boolean;
  /** Every queue's loop; resolves after `stop`. Resolved at once when not started. */
  readonly done: Promise<void>;
  /** Aborts every loop; a job already running finishes. */
  readonly stop: () => void;
};
