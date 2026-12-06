/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessQueueOutcome`, what a Worker's `queue` handler did with one batch a `worker` tier test
 *          delivered: its outcome, and what it acknowledged and asked for again, whole batch or one by one.
 * Boundary: a type only, a plain copy of what Miniflare reports, so a test never imports Miniflare's types.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */

/** What the Worker's `queue` handler did with a batch. */
export interface WorkerHarnessQueueOutcome {
  /** `ok` when the handler returned; another outcome when it threw. */
  readonly outcome: string;
  /** Whether it acknowledged the whole batch. */
  readonly ackAll: boolean;
  /** Whether it asked for the whole batch again. */
  readonly retryBatch: { readonly retry: boolean; readonly delaySeconds?: number };
  /** The ids it acknowledged one by one. */
  readonly explicitAcks: readonly string[];
  /** The ids it asked for again one by one. */
  readonly retryMessages: readonly { readonly msgId: string; readonly delaySeconds?: number }[];
}
