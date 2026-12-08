/**
 * Stackra file contract:
 * Purpose: `InProcessScheduler`, what `startInProcessScheduler` returns: whether the timer started, a promise of its
 *          loop (settled once stopped), and `stop`, which ends the loop at the next wait.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 4); the 2026-12-04 loop 1 plan, step 10, item A3.
 */

/** A started (or not started) in-process scheduler. */
export type InProcessScheduler = {
  /** Whether the switch was on, so the timer runs. */
  readonly started: boolean;
  /** The loop; resolves after `stop`. Resolved at once when not started. */
  readonly done: Promise<void>;
  /** Stops the timer; a tick already running finishes. */
  readonly stop: () => void;
};
