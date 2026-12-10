/**
 * Stackra file contract:
 * Purpose: `consumeEventBatch`, the `queue()` consumer of an integration event queue on Workers: hands each message's
 *          `EventEnvelope` to `InboxService.receiveFromTopic` with the queue's owning service, exactly as the engine
 *          target's generated subscription does, and acks it; the inbox dedupes a redelivery by the envelope id, so
 *          Cloudflare Queues' at-least-once delivery runs each event's handlers once. The owner is the verified
 *          producer (`ctx.producer`) only when the publishing relay's stamp names the same service (STA-1792).
 * Boundary: each message is settled alone, one after another, so one failure never fails the batch. A failed receipt
 *           (a listener's store down, an event this release does not know yet) is logged and retried after the job
 *           backoff by the message's delivery attempts, and dead-lettered by the queue's `max_retries` and dead letter
 *           queue (Runway settings); a receipt that answers `false` (received before, or a newer version than this
 *           release reads, whose producer publishes the older one too) is acknowledged; a body that is not an envelope
 *           is logged and acked so a poison message cannot loop. A queue is declared by one publishing service, so
 *           the generated entry passes that service as `owner`; another service's relay can still reach the queue, so
 *           the owner counts only when the envelope's stamp agrees, as on the engine target. Without an `owner` the
 *           envelope is received with no producer. `InboxService` runs unchanged: it imports nothing
 *           workerd cannot load (audited for ADR 0542: no `node:` module, the `Database` port only), and it is
 *           connected to the invocation's container first (idempotent: its isolation, ownership check, logger and
 *           relays), as the engine target's boot connects it. Structurally a `WorkerQueueHandler` of
 *           @stackra/app/worker. Each message runs as a consumer of its producer's trace (`continueMessageTrace` with
 *           the trace the message carries, `messageTraceOf`): under the producing request's correlation id, in a
 *           `process <queue>` consumer span linked to the producer's span (ADR 0147 amendment of 2026-12-09 (b)).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0511 (outbox delivery; decision 11: the verified producer); ADR
 *                     0260 (the inbox); ADR 0078 (decisions 2 to 4: the inbox deduplicates on the event id).
 */
import type { Container } from "@stackra/container";
import {
  backoffDelay,
  continueMessageTrace,
  Logger,
  messageTraceOf,
  Tracer,
} from "@stackra/contracts";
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
 * @param batch - the messages Cloudflare Queues delivers, each `{ id, body: envelope }` as the broker publisher sent.
 * @param container - the invocation's container, which binds the `InboxService` (and the `Logger`, when bound).
 * @param owner - the member of the service that publishes the queue's events: the verified producer when the
 *                envelope's stamp names it too (`InboxService.receiveFromTopic`). The generated entry always writes it
 *                (STA-1792); none: every envelope is received with no producer.
 * @throws Error only when `container` binds no `InboxService` (a wiring fault, before any message).
 * @example
 * // .stackra/entry/worker.ts
 * queues: { "orders-event-orders-order-paid-v1": (batch, container) => consumeEventBatch(batch, container, "orders") }
 */
export async function consumeEventBatch(
  batch: EventMessageBatch,
  container: Container,
  owner?: string,
): Promise<void> {
  const inbox = container.get(InboxService);
  inbox.connect(container);
  const logger = container.has(Logger) ? container.get(Logger) : undefined;
  const tracer = container.has(Tracer) ? container.get(Tracer) : undefined;
  for (const message of batch.messages)
    // each message continues the trace its producer stamped, as a consumer span under the producer's correlation id
    await continueMessageTrace(
      tracer,
      messageTraceOf(message.body),
      { destination: batch.queue, messageId: message.id, system: "cloudflare_queues" },
      () => receive(inbox, logger, batch.queue, message, owner),
    );
}

/** Receives and settles one message, its producer `owner` when the envelope's stamp agrees; never throws. */
async function receive(
  inbox: InboxService,
  logger: Logger | undefined,
  queue: string,
  message: Message,
  owner: string | undefined,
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
    // The owner is a producer only when the relay's stamp agrees; the body alone never sets one (STA-1792).
    await (owner === undefined ? inbox.receive(envelope) : inbox.receiveFromTopic(envelope, owner));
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
