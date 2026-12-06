/**
 * Stackra file contract:
 * Purpose: `QueuesMessageBatch`, a batch a Worker's `queue()` handler receives, as @stackra/queue and
 *          @stackra/outbox read it: the queue name and each message with its id, attempts, body, ack and retry.
 * Boundary: a type only, structurally the runtime's own `MessageBatch` and the same shape as @stackra/app's
 *           `WorkerMessageBatch`, so a consumer of this package is a valid `WorkerQueueHandler` without either package
 *           importing the other.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** One batch of queue messages. */
export interface QueuesMessageBatch {
  /** The queue the batch came from. */
  readonly queue: string;

  /** The messages, in delivery order. */
  readonly messages: readonly {
    readonly id: string;
    readonly timestamp: Date;
    readonly body: unknown;
    readonly attempts: number;
    readonly ack: () => void;
    readonly retry: (options?: { readonly delaySeconds?: number }) => void;
  }[];

  /** Marks every message delivered. */
  readonly ackAll: () => void;

  /** Asks for every message not acked yet again. */
  readonly retryAll: (options?: { readonly delaySeconds?: number }) => void;
}
