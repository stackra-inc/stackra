/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessMessage`, one message a `worker` tier test delivers to a Worker's `queue` handler through
 *          `WorkerHarness.queue`: its body, and optionally its id, send time and delivery attempt.
 * Boundary: a type only; unset fields are filled by the harness (a random id, now, attempt 1).
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */

/** One message delivered to the Worker's `queue` handler. */
export interface WorkerHarnessMessage {
  /** The message id; a random one when unset. */
  readonly id?: string;
  /** When it was sent; now when unset. */
  readonly timestamp?: Date;
  /** The delivery attempt, from 1. */
  readonly attempts?: number;
  /** The body, any structured-clonable value. */
  readonly body: unknown;
}
