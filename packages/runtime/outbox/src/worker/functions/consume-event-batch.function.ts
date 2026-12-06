/**
 * Stackra file contract:
 * Purpose: `consumeEventBatch`, the `queue()` consumer of an integration event queue on Workers: hands each message's
 *          `EventEnvelope` to `InboxService.receive`, exactly as the engine target's generated subscription does, and
 *          acks it; the inbox dedupes a redelivery by the envelope id, so Cloudflare Queues' at-least-once delivery runs
 *          each event's handlers once.
 * Boundary: each message is settled alone: a failed receive is retried with backoff and dead-lettered by the queue's
 *           `max_retries` and dead letter queue (Runway settings); a body that is not an envelope is reported and acked
 *           so a poison message cannot loop. `InboxService` runs unchanged (lane `queue` checks it imports nothing
 *           workerd cannot load). Structurally a `WorkerQueueHandler` of @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery); ADR 0260 (the inbox).
 */
import type { Container } from "@stackra/container";

import type { EventMessageBatch } from "#worker/types/event-message-batch.type";

/**
 * Receives and settles every event of `batch` in `container` (the invocation's request container).
 *
 * @throws Error always, until lane `queue` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * queues: { "orders-order-paid-v1": consumeEventBatch }
 */
export function consumeEventBatch(_batch: EventMessageBatch, _container: Container): Promise<void> {
  throw new Error("not implemented in contract: consumeEventBatch (STA-3397, lane queue)");
}
