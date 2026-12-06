/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessQueueConsumer`, the consumer settings of one queue a `worker` tier harness starts, as Miniflare
 *          5 takes them in a `queue` trigger: batch size and wait, retries, dead letter queue and retry delay.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */

/** The consumer settings of one queue, as Miniflare takes them. */
export interface WorkerHarnessQueueConsumer {
  /** Messages per batch. */
  readonly maxBatchSize?: number;
  /** Seconds to wait for a full batch. */
  readonly maxBatchTimeout?: number;
  /** Deliveries before a message goes to the dead letter queue. */
  readonly maxRetries?: number;
  /** The dead letter queue's name. */
  readonly deadLetterQueue?: string;
  /** Seconds before a retried message is delivered again. */
  readonly retryDelay?: number;
}
