/**
 * Stackra file contract:
 * Purpose: unit tests of `consumeEventBatch`: each message's envelope is received by the inbox and acknowledged; a
 *          redelivered envelope (in the same batch or a later one) runs its listener once and is acknowledged; the
 *          inbox is connected to the invocation's container first; a receipt that fails is logged and retried after
 *          the job backoff by its delivery attempts, without failing the rest of the batch; a body that is not an
 *          envelope is logged and acknowledged.
 * Boundary: test only; the real `InboxService` over the memory inbox, the real bus with one listener and a fixed clock,
 *           a stand-in database, and a map container; messages are built as Cloudflare Queues delivers what the broker
 *           event publisher sent (`{ id, body: envelope }`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0078 (decisions 2 to 4); ADR 0260.
 */
import type { AnyClass, Container } from "@stackra/container";
import { Logger } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { EventBus, IntegrationEvent, Listener } from "@stackra/events";
import { describe, expect, it } from "@stackra/testing";
import { registerSchemas } from "@stackra/validation";
import { vi } from "vitest";
import { z } from "zod";

import type { EventEnvelope } from "#contracts/index";
import { OUTBOX_LOG_EVENTS } from "#core/constants/outbox-log-events.constant";
import { MemoryInboxDriver } from "#core/drivers/memory-inbox.driver";
import { registerEventNames } from "#core/functions/register-event-names.function";
import { InboxService } from "#node/services/inbox.service";
import { consumeEventBatch } from "#worker/functions/consume-event-batch.function";
import type { EventMessageBatch } from "#worker/types/event-message-batch.type";

const NOON = new Date(Date.UTC(2026, 11, 6, 12));

const clock = { now: () => new Date(NOON) } as Clock;

class NotePublished extends IntegrationEvent({ name: "note.published" }) {
  noteId!: string;
}

registerSchemas([[NotePublished, z.object({ noteId: z.string() })]]);
registerEventNames([{ type: NotePublished, name: "notes.note.published.v1" }]);

/** Counts each event it hears. */
class CountingListener extends Listener {
  readonly heard: string[] = [];

  async handle(event: NotePublished): Promise<void> {
    this.heard.push(event.noteId);
  }
}

/** Records each error event. */
class RecordingLogger extends Logger {
  readonly errors: string[] = [];

  debug(): void {}

  info(): void {}

  warn(): void {}

  error(event: string): void {
    this.errors.push(event);
  }
}

/** The envelope of a published note. */
function envelopeOf(id: string, type = "notes.note.published.v1"): EventEnvelope {
  return {
    id,
    type,
    occurredAt: NOON.toISOString(),
    meta: { correlationId: "cor_1" } as never,
    data: { noteId: `not_${id}` },
  };
}

/** A message as Cloudflare Queues delivers what the broker event publisher sent. */
function messageOf(body: unknown, attempts = 1) {
  return {
    id: `msg_${Math.random().toString(36).slice(2)}`,
    timestamp: NOON,
    body,
    attempts,
    ack: vi.fn(),
    retry: vi.fn(),
  };
}

/** A batch of `messages`. */
function batchOf(messages: ReturnType<typeof messageOf>[]): EventMessageBatch {
  return {
    queue: "notes-event-notes-note-published-v1",
    messages,
    ackAll: vi.fn(),
    retryAll: vi.fn(),
  };
}

/** The consumer's world: an inbox with one listener in a map container. */
function setup() {
  const bus = new EventBus(clock);
  const listener = new CountingListener();
  bus.subscribe(NotePublished, listener);
  const database = {
    transaction: async <T>(work: () => Promise<T>) => work(),
    withScope: async <T>(_scope: unknown, work: () => Promise<T>) => work(),
  } as unknown as Database;
  const inbox = new InboxService(new MemoryInboxDriver(), bus, database, clock);
  const connect = vi.spyOn(inbox, "connect");
  const logger = new RecordingLogger();
  const bound = new Map<AnyClass, object>([
    [InboxService, inbox],
    [Logger, logger],
  ]);
  const container = {
    has: (type: AnyClass) => bound.has(type),
    get: <T extends object>(type: AnyClass<T>): T => bound.get(type) as T,
  } as unknown as Container;
  return { listener, logger, container, connect };
}

describe(consumeEventBatch, () => {
  it("receives each envelope once, acknowledging every delivery of it", async () => {
    const { listener, container, connect } = setup();
    const first = messageOf({ id: "evt_1", body: envelopeOf("evt_1") });
    const again = messageOf({ id: "evt_1", body: envelopeOf("evt_1") }, 2);
    const other = messageOf({ id: "evt_2", body: envelopeOf("evt_2") });
    await consumeEventBatch(batchOf([first, again, other]), container);
    const later = messageOf({ id: "evt_1", body: envelopeOf("evt_1") }, 3);
    await consumeEventBatch(batchOf([later]), container);
    expect(listener.heard).toEqual(["not_evt_1", "not_evt_2"]);
    for (const message of [first, again, other, later]) {
      expect(message.ack).toHaveBeenCalledOnce();
      expect(message.retry).not.toHaveBeenCalled();
    }
    expect(connect).toHaveBeenCalledWith(container);
  });

  it("logs and retries a failed receipt after the backoff, settling the rest of the batch", async () => {
    const { listener, logger, container } = setup();
    const unknown = messageOf(
      { id: "evt_9", body: envelopeOf("evt_9", "notes.note.unknown.v1") },
      2,
    );
    const fine = messageOf({ id: "evt_3", body: envelopeOf("evt_3") });
    await consumeEventBatch(batchOf([unknown, fine]), container);
    expect(logger.errors).toEqual([OUTBOX_LOG_EVENTS.receiptFailed]);
    const [[{ delaySeconds }]] = unknown.retry.mock.calls as [[{ delaySeconds: number }]];
    expect(delaySeconds).toBeGreaterThanOrEqual(20);
    expect(delaySeconds).toBeLessThanOrEqual(30);
    expect(unknown.ack).not.toHaveBeenCalled();
    expect(listener.heard).toEqual(["not_evt_3"]);
    expect(fine.ack).toHaveBeenCalledOnce();
  });

  it("acknowledges a body that is not an envelope, logging it", async () => {
    const { logger, container } = setup();
    const poison = messageOf({ id: "evt_x", body: { nope: true } });
    await consumeEventBatch(batchOf([poison]), container);
    expect(poison.ack).toHaveBeenCalledOnce();
    expect(logger.errors).toEqual([OUTBOX_LOG_EVENTS.messagePoisoned]);
  });
});
