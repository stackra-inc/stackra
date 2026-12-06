/**
 * Stackra file contract:
 * Purpose: `consumeEventBatch`, the `queue()` consumer of an integration event queue on Workers: hands each message's
 *          `EventEnvelope` to `InboxService.receive`, exactly as the engine target's generated subscription does, and
 *          acks it; the inbox dedupes a redelivery by the envelope id, so Cloudflare Queues' at-least-once delivery runs
 *          each event's handlers once.
 * Boundary: each message is settled alone, one after another, so one failure never fails the batch. A failed receipt
 *           (a listener's store down, an event this release does not know yet) is logged and retried after the job
 *           backoff by the message's delivery attempts, and dead-lettered by the queue's `max_retries` and dead letter
 *           queue (Runway settings); a receipt that answers `false` (received before, or a newer version than this
 *           release reads, whose producer publishes the older one too) is acknowledged; a body that is not an envelope
 *           is logged and acked so a poison message cannot loop. `InboxService` runs unchanged: it imports nothing
 *           workerd cannot load (audited for ADR 0542: no `node:` module, the `Database` port only), and it is
 *           connected to the invocation's container first (idempotent: its isolation, ownership check, logger and
 *           relays), as the engine target's boot connects it. Structurally a `WorkerQueueHandler` of
 *           @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery); ADR 0260 (the inbox); ADR 0078 (decisions 2
 *                     to 4: the inbox deduplicates on the event id).
 */
import type { Container } from "@stackra/container";
import { backoffDelay, Logger } from "@stackra/contracts";
import { JOB_BACKOFF } from "@stackra/queue";

import type { EventEnvelope } from "#contracts/types/event-envelope.type";
import { OUTBOX_LOG_EVENTS } from "#core/constants/outbox-log-events.constant";
import { InboxService } from "#node/services/inbox.service";
import { EVENT_MESSAGE_SCHEMA } from "#worker/constants/event-message-schema.constant";
import type { EventMessageBatch } from "#worker/types/event-message-batch.type";

/** Queues' longest retry delay: 12 hours. */
const MAX_DELAY_SECONDS = 43_200;

/** One message of a batch. */
type Message = EventMessageBatch["messages"][number];

/**
 * Receives and settles every event of `batch` in `container` (the invocation's request container).
 *
 * @throws Error only when `container` binds no `InboxService` (a wiring fault, before any message).
 * @example
 * // .stackra/entry/worker.ts
 * queues: { "orders-event-orders-order-paid-v1": consumeEventBatch }
 */
export async function consumeEventBatch(
  batch: EventMessageBatch,
  container: Container,
): Promise<void> {
  const inbox = container.get(InboxService);
  inbox.connect(container);
  const logger = container.has(Logger) ? container.get(Logger) : undefined;
  for (const message of batch.messages) await receive(inbox, logger, batch.queue, message);
}

/** Receives and settles one message; never throws. */
async function receive(
  inbox: InboxService,
  logger: Logger | undefined,
  queue: string,
  message: Message,
): Promise<void> {
  const parsed = EVENT_MESSAGE_SCHEMA.safeParse(message.body);
  if (!parsed.success) {
    logger?.error(OUTBOX_LOG_EVENTS.messagePoisoned, {
      queue,
      messageId: message.id,
      cause: parsed.error,
    });
    message.ack();
    return;
  }
  const envelope = parsed.data.body as unknown as EventEnvelope;
  try {
    await inbox.receive(envelope);
    message.ack();
  } catch (error) {
    logger?.error(OUTBOX_LOG_EVENTS.receiptFailed, {
      queue,
      messageId: message.id,
      eventId: envelope.id,
      type: envelope.type,
      attempts: message.attempts,
      cause: error,
    });
    const wait = backoffDelay(JOB_BACKOFF, Math.max(1, Math.trunc(message.attempts)));
    message.retry({
      delaySeconds: Math.min(MAX_DELAY_SECONDS, Math.max(1, Math.ceil(wait / 1000))),
    });
  }
}
