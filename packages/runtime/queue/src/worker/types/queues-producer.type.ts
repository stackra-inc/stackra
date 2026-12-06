/**
 * Stackra file contract:
 * Purpose: `QueuesProducer`, a Cloudflare Queues producer binding as @stackra/queue reads it: `send` one body and
 *          `sendBatch` many, each with an optional delay.
 * Boundary: a type only, structurally the runtime's own `Queue`, so this package needs no Workers type package. A body
 *           is JSON (`contentType: "json"`); Queues caps one message at 128 KB and a delay at 12 hours.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** A Cloudflare Queues producer binding. */
export interface QueuesProducer {
  /** Sends one message. */
  readonly send: (
    body: unknown,
    options?: { readonly contentType?: "json"; readonly delaySeconds?: number },
  ) => Promise<void>;

  /** Sends up to 100 messages at once. */
  readonly sendBatch: (
    messages: readonly {
      readonly body: unknown;
      readonly contentType?: "json";
      readonly delaySeconds?: number;
    }[],
  ) => Promise<void>;
}
