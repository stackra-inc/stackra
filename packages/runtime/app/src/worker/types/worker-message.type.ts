/**
 * Stackra file contract:
 * Purpose: `WorkerMessage`, one Cloudflare Queues message as the Workers service runtime hands it to a queue handler:
 *          its id, when it was sent, how many times it was delivered, its body and the per-message ack and retry.
 * Boundary: a type only, structurally the runtime's own `Message`, so this package needs no Workers type package; the
 *           member's `wrangler types` declarations stay the source of the full type. The body is what the producer
 *           sent (a `BrokerMessage` for Stackra's own queues); a handler checks it before use.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: events and jobs on Cloudflare Queues); ADR 0297 (web runtime on Workers).
 */

/** One delivered queue message. */
export interface WorkerMessage<Body = unknown> {
  /** The message id Cloudflare Queues assigned. */
  readonly id: string;

  /** When the producer sent it. */
  readonly timestamp: Date;

  /** The body the producer sent. */
  readonly body: Body;

  /** How many times this message was delivered, this delivery included (1 on the first). */
  readonly attempts: number;

  /** Marks the message delivered, whatever happens to the rest of the batch. */
  readonly ack: () => void;

  /** Asks for the message again, after `delaySeconds` when given; counts toward the consumer's `max_retries`. */
  readonly retry: (options?: { readonly delaySeconds?: number }) => void;
}
