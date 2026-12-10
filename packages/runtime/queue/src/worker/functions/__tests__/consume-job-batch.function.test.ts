/**
 * Stackra file contract:
 * Purpose: unit tests of `consumeJobBatch`: a delivered job claims its row, runs through the pipeline as the shared
 *          runner does (done: removed; failed: its retry published and the row waiting; last attempt: dead-lettered;
 *          a chain's next link pushed in a transaction of its own, published too) and the message is acknowledged; a
 *          duplicate or early delivery is retried with the time remaining; a settled one is acknowledged; a body that
 *          is not a job is logged and acknowledged; a scoped job with no isolation bound, and a store or broker failing
 *          while the outcome is recorded, are logged and retried after the job backoff, one message never failing the
 *          batch; a crashed attempt and a failed delivery are reported once each, a refusal never (STA-3953).
 * Boundary: test only; a map resolver with an allowing `AccessControl`, the `cloudflare_queues` driver over a stand-in
 *           database and a recording broker, a manual clock, and messages built from what the broker recorded, as
 *           Cloudflare Queues would deliver them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (decisions 1 and 2).
 */
import { Action } from "@stackra/actions";
import type { Resolver } from "@stackra/actions";
import { AccessControl, CallIsolation } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { type AnyClass, type Container, Driver } from "@stackra/container";
import {
  type Actor,
  ActorKind,
  Backoff,
  Clock,
  Duration,
  Logger,
  type PublicId,
} from "@stackra/contracts";
import { Database } from "@stackra/database";
import { ErrorKind, MemoryErrorReporterDriver, Refusal } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";
import type { Mock } from "vitest";

import { QueueConfig } from "#config/queue.config";
import { JobStatus, QueueDriver } from "#contracts/index";
import type { QueuedJob } from "#contracts/index";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { QueueService } from "#core/services/queue.service";
import { jobsTable } from "#worker/__tests__/fixtures/jobs-table.fixture";
import { RecordingBroker } from "#worker/__tests__/fixtures/recording-broker.fixture";
import { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";
import { consumeJobBatch } from "#worker/functions/consume-job-batch.function";
import type { QueuesMessageBatch } from "#worker/types/queues-message-batch.type";

const NOON = Date.UTC(2026, 11, 6, 12);

/** A clock a test moves. */
class ManualClock extends Clock {
  time = NOON;

  now(): Date {
    return new Date(this.time);
  }
}

class AllowAll extends Driver(AccessControl) {
  async require(): Promise<void> {}

  async authorize(): Promise<void> {}
}

/** Records each event a level was written with. */
class RecordingLogger extends Logger {
  readonly errors: string[] = [];

  debug(): void {}

  info(): void {}

  warn(): void {}

  error(event: string): void {
    this.errors.push(event);
  }
}

class ProviderDownError extends Refusal({ kind: ErrorKind.Unavailable }) {}

/** Indexes a note; its input says how it ends. */
class IndexNoteAction extends Action({
  key: "note.index",
  actors: [ActorKind.System],
  job: { queue: "notes", retries: 1, backoff: Backoff.Fixed, deadLetter: true },
}) {
  readonly indexed: string[] = [];

  async handle(input: { noteId: string; down?: boolean; crash?: boolean }): Promise<void> {
    if (input.down === true) throw ProviderDownError.create();
    if (input.crash === true) throw new Error("search index unreachable");
    this.indexed.push(input.noteId);
  }
}

/** A chain's second link. */
class NotifyAction extends Action({
  key: "note.notify",
  actors: [ActorKind.System],
  job: { queue: "notes" },
}) {
  readonly notified: string[] = [];

  async handle(input: { noteId: string }): Promise<void> {
    this.notified.push(input.noteId);
  }
}

/** A waiting job of `IndexNoteAction`, due now, with `fields` on top. */
function jobOf(clock: Clock, id: string, fields: Partial<QueuedJob> = {}): QueuedJob {
  return {
    id: id as PublicId<"job">,
    queue: "notes",
    key: "note.index",
    input: { noteId: "not_1" },
    status: JobStatus.Waiting,
    attempts: 0,
    runAt: clock.now(),
    lease: Duration.minutes(6),
    ...fields,
  };
}

/** One delivered message as the consumer reads it (any body), with spies for its settlement. */
interface DeliveredMessage {
  readonly id: string;
  readonly timestamp: Date;
  readonly body: unknown;
  readonly attempts: number;
  readonly ack: Mock;
  readonly retry: Mock;
}

/** A message as Cloudflare Queues delivers a recorded publish, with spies for its settlement. */
function messageOf(sent: ReturnType<RecordingBroker["sentAt"]>, attempts = 1): DeliveredMessage {
  return {
    id: sent.message.id,
    timestamp: new Date(NOON),
    body: { id: sent.message.id, body: sent.message.body },
    attempts,
    ack: vi.fn(),
    retry: vi.fn(),
  };
}

/** A batch of `messages` from queue `example-queue-notes`. */
function batchOf(messages: readonly DeliveredMessage[]): QueuesMessageBatch {
  return { queue: "example-queue-notes", messages, ackAll: vi.fn(), retryAll: vi.fn() };
}

/** The consumer's world: the driver, the queue service, the actions and the resolver as a container. */
function setup(extra: readonly (readonly [AnyClass, object])[] = []) {
  const table = jobsTable();
  const broker = new RecordingBroker(table.log);
  const clock = new ManualClock();
  const driver = new CloudflareQueuesQueueDriver(
    broker,
    table.database,
    clock,
    buildConfig(QueueConfig),
  );
  const index = new IndexNoteAction();
  const notify = new NotifyAction();
  const logger = new RecordingLogger();
  const bound = new Map<AnyClass, object>([
    [AccessControl, new AllowAll()],
    [QueueDriver, driver],
    [Clock, clock],
    [Logger, logger],
    [IndexNoteAction, index],
    [NotifyAction, notify],
    ...extra,
  ]);
  const resolver: Resolver = {
    has: (type) => bound.has(type),
    get: <T extends object>(type: AnyClass<T>): T => {
      const instance = bound.get(type);
      if (instance === undefined) throw new Error(`${type.name} is not bound`);
      return instance as T;
    },
  };
  const container = resolver as unknown as Container;
  return {
    ...table,
    broker,
    clock,
    driver,
    index,
    notify,
    logger,
    container,
    queue: new QueueService(driver, clock),
  };
}

describe(consumeJobBatch, () => {
  it("runs a delivered job, removes its row and acknowledges the message", async () => {
    const { queue, broker, container, index, rows } = setup();
    const id = await queue.push(IndexNoteAction, { noteId: "not_1" });
    const message = messageOf(broker.sentAt(0));
    await consumeJobBatch(batchOf([message]), container);
    expect(index.indexed).toEqual(["not_1"]);
    expect(rows.has(String(id))).toBe(false);
    expect(message.ack).toHaveBeenCalledOnce();
    expect(message.retry).not.toHaveBeenCalled();
  });

  it("records a failed attempt as a retry published for its backoff, and acknowledges the message", async () => {
    const { queue, broker, container, rows } = setup();
    const id = await queue.push(IndexNoteAction, { noteId: "not_1", down: true });
    const message = messageOf(broker.sentAt(0));
    await consumeJobBatch(batchOf([message]), container);
    expect(rows.get(String(id))).toMatchObject({ status: "waiting", attempts: 1 });
    expect(broker.sent[1]?.message.id).toBe(`${id}:1`);
    // The fixed 10-second backoff with the job curve's added jitter (up to half again).
    expect(broker.sent[1]?.message.delaySeconds).toBeGreaterThanOrEqual(10);
    expect(broker.sent[1]?.message.delaySeconds).toBeLessThanOrEqual(15);
    expect(message.ack).toHaveBeenCalledOnce();
  });

  it("dead-letters the job after its last attempt", async () => {
    const { queue, broker, container, rows, clock } = setup();
    const id = await queue.push(IndexNoteAction, { noteId: "not_1", down: true });
    await consumeJobBatch(batchOf([messageOf(broker.sentAt(0))]), container);
    clock.time = NOON + 20_000;
    const last = messageOf(broker.sentAt(1));
    await consumeJobBatch(batchOf([last]), container);
    expect(rows.get(String(id))).toMatchObject({ status: "dead", attempts: 2 });
    expect(last.ack).toHaveBeenCalledOnce();
  });

  it("queues a chain's next link in a transaction of its own and publishes it", async () => {
    const transaction = vi.fn(async (work: () => Promise<unknown>) => work());
    const { queue, broker, container, notify, clock } = setup([[Database, { transaction }]]);
    await queue.chain([
      { type: IndexNoteAction, input: { noteId: "not_1" } },
      { type: NotifyAction, input: { noteId: "not_1" } },
    ]);
    await consumeJobBatch(batchOf([messageOf(broker.sentAt(0))]), container);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { requiresNew: true });
    clock.time += 1;
    await consumeJobBatch(batchOf([messageOf(broker.sentAt(1))]), container);
    expect(notify.notified).toEqual(["not_1"]);
  });

  it("retries an early delivery for the time remaining and a duplicate until the lease ends", async () => {
    const { queue, broker, container, driver, clock } = setup();
    await driver.push(jobOf(clock, "job_later", { runAt: new Date(NOON + 30_000) }));
    // Delivered at noon, before its time (a clock behind Queues'): retried for the 30 seconds left.
    const early = messageOf(broker.sentAt(0));
    await consumeJobBatch(batchOf([early]), container);
    expect(early.retry).toHaveBeenCalledWith({ delaySeconds: 30 });
    expect(early.ack).not.toHaveBeenCalled();
    // A second delivery while the first holds the lease waits for the lease.
    await queue.push(IndexNoteAction, { noteId: "not_2" });
    const sent = broker.sentAt(1);
    await driver.claim(broker.deliveredAt(1), clock.now());
    const duplicate = messageOf(sent);
    await consumeJobBatch(batchOf([duplicate]), container);
    expect(duplicate.retry).toHaveBeenCalledWith({ delaySeconds: 6 * 60 });
  });

  it("acknowledges a delivery whose job is settled, and a body that is not a job", async () => {
    const { queue, broker, container, logger, clock, rows } = setup();
    const id = await queue.push(IndexNoteAction, { noteId: "not_1" });
    rows.delete(String(id));
    clock.time = NOON + 120_000;
    const settled = messageOf(broker.sentAt(0));
    const poison = { ...messageOf(broker.sentAt(0)), id: "msg_poison", body: { nope: true } };
    await consumeJobBatch(batchOf([settled, poison]), container);
    expect(settled.ack).toHaveBeenCalledOnce();
    expect(poison.ack).toHaveBeenCalledOnce();
    expect(logger.errors).toEqual([QUEUE_LOG_EVENTS.messagePoisoned]);
  });

  it("refuses a scoped job with no isolation bound before touching its row, then lets Queues retry it", async () => {
    const { broker, container, logger, rows, driver, clock } = setup();
    const scope = { id: "scp_acme" as never, path: "platform.app.scp_acme" };
    await driver.push(jobOf(clock, "job_scoped", { scope }));
    const message = messageOf(broker.sentAt(0), 3);
    await consumeJobBatch(batchOf([message]), container);
    expect(rows.get("job_scoped")?.attempts).toBe(0);
    expect(logger.errors).toEqual([QUEUE_LOG_EVENTS.deliveryFailed]);
    const [[{ delaySeconds }]] = message.retry.mock.calls as [[{ delaySeconds: number }]];
    expect(delaySeconds).toBeGreaterThanOrEqual(40);
    expect(delaySeconds).toBeLessThanOrEqual(60);
  });

  it("claims a scoped job in its own scope's isolation as the queue worker", async () => {
    const runs: [Actor, unknown][] = [];
    class RecordingIsolation extends Driver(CallIsolation) {
      run<T>(actor: Actor, scope: unknown, work: () => Promise<T>): Promise<T> {
        runs.push([actor, scope]);
        return work();
      }
    }
    const { broker, container, driver, clock } = setup([[CallIsolation, new RecordingIsolation()]]);
    const scope = { id: "scp_acme" as never, path: "platform.app.scp_acme" };
    await driver.push(jobOf(clock, "job_scoped", { scope }));
    await consumeJobBatch(batchOf([messageOf(broker.sentAt(0))]), container);
    expect(runs[0]).toEqual([{ kind: ActorKind.System, id: "sys_queue_worker" }, scope]);
  });

  it("logs and retries a delivery whose outcome cannot be recorded, without failing the rest of the batch", async () => {
    const { queue, broker, container, logger, index } = setup();
    await queue.push(IndexNoteAction, { noteId: "not_1", down: true });
    await queue.push(IndexNoteAction, { noteId: "not_2" });
    const failing = messageOf(broker.sentAt(0));
    const fine = messageOf(broker.sentAt(1));
    broker.fail = true;
    await consumeJobBatch(batchOf([failing, fine]), container);
    expect(logger.errors).toEqual([QUEUE_LOG_EVENTS.deliveryFailed]);
    expect(failing.retry).toHaveBeenCalledOnce();
    expect(index.indexed).toEqual(["not_2"]);
    expect(fine.ack).toHaveBeenCalledOnce();
  });

  it("reports a crashed attempt and a failed delivery once each, and a refusal never (STA-3953)", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const { queue, broker, container } = setup([[ErrorReporter, reporter]]);
    await queue.push(IndexNoteAction, { noteId: "not_1", crash: true });
    await queue.push(IndexNoteAction, { noteId: "not_2", down: true });
    await consumeJobBatch(
      batchOf([messageOf(broker.sentAt(0)), messageOf(broker.sentAt(1))]),
      container,
    );
    expect(reporter.errors).toEqual([
      expect.objectContaining({ message: "search index unreachable" }),
    ]);
    reporter.clear();
    // a refused attempt whose retry cannot be published: the broker's error, reported once by the delivery
    await queue.push(IndexNoteAction, { noteId: "not_3", down: true });
    const stuck = messageOf(broker.sentAt(broker.sent.length - 1));
    broker.fail = true;
    await consumeJobBatch(batchOf([stuck]), container);
    expect(reporter.errors).toEqual([expect.objectContaining({ message: "broker down" })]);
  });
});
