/**
 * Stackra file contract:
 * Purpose: unit tests of `consumeEventBatch`: each message's envelope is received by the inbox and acknowledged; a
 *          redelivered envelope (in the same batch or a later one) runs its listener once and is acknowledged; the
 *          inbox is connected to the invocation's container first; the queue's owner is the listener's
 *          `ctx.producer` only when the publishing relay's stamp names it too, and no owner means no producer
 *          (STA-1792); a receipt that fails is logged and retried after
 *          the job backoff by its delivery attempts, without failing the rest of the batch; a body that is not an
 *          envelope is logged and acknowledged; a failed receipt's fault is reported once and an unknown event (a refusal)
 *          never (STA-3953).
 * Boundary: test only; the real `InboxService` over the memory inbox, the real bus with one listener and a fixed clock,
 *           a stand-in database, and a map container; messages are built as Cloudflare Queues delivers what the broker
 *           event publisher sent (`{ id, body: envelope }`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0078 (decisions 2 to 4); ADR 0260; ADR 0511
 *                     (decision 11: the verified producer).
 */
import type { AnyClass, Container } from "@stackra/container";
import { Logger } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { MemoryErrorReporterDriver } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { EventBus, IntegrationEvent, Listener, type ListenerContext } from "@stackra/events";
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

/** Counts each event it hears, with the producer its context names. */
class CountingListener extends Listener {
  readonly heard: string[] = [];

  readonly producers: (string | undefined)[] = [];

  async handle(event: NotePublished, ctx: ListenerContext): Promise<void> {
    this.heard.push(event.noteId);
    this.producers.push(ctx.producer);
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

/** The envelope of a published note, stamped by the relay of `producer` when one is given. */
function envelopeOf(
  id: string,
  type = "notes.note.published.v1",
  producer?: string,
): EventEnvelope {
  return {
    id,
    type,
    occurredAt: NOON.toISOString(),
    meta: { correlationId: "cor_1" } as never,
    ...(producer === undefined ? {} : { producer }),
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

/** The consumer's world: an inbox with one listener in a map container, and `extra` bindings. */
function setup(extra: readonly (readonly [AnyClass, object])[] = []) {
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
  const bound = new Map<AnyClass, object>([[InboxService, inbox], [Logger, logger], ...extra]);
  const container = {
    has: (type: AnyClass) => bound.has(type),
    get: <T extends object>(type: AnyClass<T>): T => bound.get(type) as T,
  } as unknown as Container;
  return { listener, logger, container, connect, inbox };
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

  it("hands the queue's owner as the producer only when the relay's stamp names it (STA-1792)", async () => {
    const { listener, container } = setup();
    const stamped = messageOf({ id: "evt_4", body: envelopeOf("evt_4", undefined, "notes") });
    const other = messageOf({ id: "evt_5", body: envelopeOf("evt_5", undefined, "billing") });
    const bare = messageOf({ id: "evt_6", body: envelopeOf("evt_6") });
    await consumeEventBatch(batchOf([stamped, other, bare]), container, "notes");
    expect(listener.heard).toEqual(["not_evt_4", "not_evt_5", "not_evt_6"]);
    expect(listener.producers).toEqual(["notes", undefined, undefined]);
    for (const message of [stamped, other, bare]) expect(message.ack).toHaveBeenCalledOnce();
  });

  it("names no producer without an owner, whatever the envelope claims", async () => {
    const { listener, container } = setup();
    const claimed = messageOf({ id: "evt_7", body: envelopeOf("evt_7", undefined, "notes") });
    await consumeEventBatch(batchOf([claimed]), container);
    expect(listener.producers).toEqual([undefined]);
    expect(claimed.ack).toHaveBeenCalledOnce();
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

  it("reports a fault of a failed receipt once, and an unknown event never (STA-3953)", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const { container, inbox } = setup([[ErrorReporter, reporter]]);
    const down = new Error("inbox store unreachable");
    vi.spyOn(inbox, "receive").mockRejectedValueOnce(down);
    const failed = messageOf({ id: "evt_c", body: envelopeOf("evt_c") });
    const unknown = messageOf({ id: "evt_u", body: envelopeOf("evt_u", "notes.note.unknown.v1") });
    await consumeEventBatch(batchOf([failed, unknown]), container);
    expect(reporter.errors).toEqual([down]);
    expect(failed.retry).toHaveBeenCalledOnce();
    expect(unknown.retry).toHaveBeenCalledOnce();
  });
});
