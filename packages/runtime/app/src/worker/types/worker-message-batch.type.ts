/**
 * Stackra file contract:
 * Purpose: `WorkerMessageBatch`, the batch a Worker's `queue()` handler receives: the queue's name, its messages and
 *          the whole-batch ack and retry.
 * Boundary: a type only, structurally the runtime's own `MessageBatch`, so this package needs no Workers type package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0297.
 */
import type { WorkerMessage } from "#worker/types/worker-message.type";

/** One batch of queue messages. */
export interface WorkerMessageBatch<Body = unknown> {
  /** The queue the batch came from, as its wrangler `queues.consumers[].queue` names it. */
  readonly queue: string;

  /** The messages, in delivery order. */
  readonly messages: readonly WorkerMessage<Body>[];

  /** Marks every message delivered. */
  readonly ackAll: () => void;

  /** Asks for every message not acked yet again, after `delaySeconds` when given. */
  readonly retryAll: (options?: { readonly delaySeconds?: number }) => void;
}
