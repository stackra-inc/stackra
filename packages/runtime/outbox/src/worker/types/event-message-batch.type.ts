/**
 * Stackra file contract:
 * Purpose: `EventMessageBatch`, a Cloudflare Queues batch of integration events as @stackra/outbox reads it: the queue
 *          name and each message with its id, attempts, body (a `BrokerMessage` whose body is an `EventEnvelope`), ack
 *          and retry.
 * Boundary: a type only, structurally the runtime's own `MessageBatch` and the same shape as @stackra/app's
 *           `WorkerMessageBatch`, so `consumeEventBatch` is a valid `WorkerQueueHandler` without either package
 *           importing the other.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511.
 */

/** One batch of event messages. */
export interface EventMessageBatch {
  /** The queue the batch came from (an integration topic's queue). */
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
