/**
 * Stackra file contract:
 * Purpose: unit tests of `relayOutbox`: it connects the relay to the invocation's container with the deployment
 *          identity the generated entry writes (STA-1792: the producer every envelope names, the wire names it may
 *          publish), or with none, and runs passes until one handles nothing, answering the count they handled; it stops at `WORKER_RELAY_LIMITS.maxPasses`, and starts no
 *          pass once the budget on the bound clock is spent; a pass that fails rejects, for the Cron Trigger to log.
 *          And the whole event path on Workers, where `outbox.publisher` is `broker` and `queue.broker.driver` is
 *          `cloudflare_queues` (STA-3846): a firing over the transactional outbox enqueues each due row once through
 *          `BrokerEventPublisherDriver`, as `{ id, body }` with the event id as the idempotency key, and deletes the
 *          row; a row the broker refuses stays in the outbox with its attempt counted and its error kept, waits out
 *          its backoff, and the next firing after it enqueues it again under the same id (at least once; the
 *          consumer's inbox deduplicates).
 * Boundary: test only; the relay and the clock are stand-ins under the `OutboxRelayService` and `Clock` tokens (a pass
 *           itself is tested with the service). The event-path cases run the real relay over the memory outbox, the
 *           memory lock driver and a stand-in database, with a recording `BrokerPublisher` in place of the Cloudflare
 *           Queues producer (whose own sending is tested in @stackra/queue).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0511 (decision 11: the verified producer); ADR
 *                     0142 (decision 1: transports are drivers); ADR 0078 (decision 4: the relay).
 */
import { buildConfig } from "@stackra/config";
import { type AnyClass, type Container, Driver } from "@stackra/container";
import { Clock } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import { BrokerPublisher } from "@stackra/queue/contracts";
import type { BrokerMessage } from "@stackra/queue/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OutboxConfig } from "#config/outbox.config";
import { MessageKind } from "#contracts/index";
import type { OutboxMessage } from "#contracts/index";
import { BrokerEventPublisherDriver } from "#core/drivers/broker-event-publisher.driver";
import { MemoryChangeFeedDriver } from "#core/drivers/memory-change-feed.driver";
import { MemoryOutboxDriver } from "#core/drivers/memory-outbox.driver";
import { OutboxRelayService } from "#node/services/outbox-relay.service";
import { WORKER_RELAY_LIMITS } from "#worker/constants/worker-relay-limits.constant";
import { relayOutbox } from "#worker/functions/relay-outbox.function";

/** A clock a test moves. */
class ManualClock extends Clock {
  time = 0;

  now(): Date {
    return new Date(this.time);
  }
}

/** A container binding a stand-in relay whose passes answer `relay`, and `clock` when given. */
function setup(relay: () => Promise<number>, clock?: Clock) {
  const stand = { connect: vi.fn(), relay: vi.fn(relay) };
  const container = {
    has: (type: AnyClass) => type === OutboxRelayService || (type === Clock && clock !== undefined),
    get: (type: AnyClass) => (type === Clock ? clock : stand),
  } as unknown as Container;
  return { stand, container };
}

describe(relayOutbox, () => {
  it("connects the relay and runs passes until one handles nothing, answering their count", async () => {
    const counts = [100, 40, 0];
    const { stand, container } = setup(async () => counts.shift() ?? 0);
    expect(await relayOutbox(container)).toBe(140);
    expect(stand.connect).toHaveBeenCalledWith(container, undefined);
    expect(stand.relay).toHaveBeenCalledTimes(3);
  });

  it("connects the relay with the deployment identity, so envelopes name their producer (STA-1792)", async () => {
    const { stand, container } = setup(async () => 0);
    const identity = { service: "orders", publishes: ["orders.order.paid.v1"] };
    await relayOutbox(container, identity);
    expect(stand.connect).toHaveBeenCalledWith(container, identity);
    // connected before the first pass, so the first envelope already carries the stamp
    expect(stand.connect.mock.invocationCallOrder[0]).toBeLessThan(
      stand.relay.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("runs one pass when nothing is due", async () => {
    const { stand, container } = setup(async () => 0);
    expect(await relayOutbox(container)).toBe(0);
    expect(stand.relay).toHaveBeenCalledOnce();
  });

  it("stops at the most passes one firing runs", async () => {
    const { stand, container } = setup(async () => 100);
    expect(await relayOutbox(container)).toBe(100 * WORKER_RELAY_LIMITS.maxPasses);
    expect(stand.relay).toHaveBeenCalledTimes(WORKER_RELAY_LIMITS.maxPasses);
  });

  it("starts no pass once the budget on the bound clock is spent", async () => {
    const clock = new ManualClock();
    const { stand, container } = setup(async () => {
      clock.time += WORKER_RELAY_LIMITS.budgetMs;
      return 100;
    }, clock);
    expect(await relayOutbox(container)).toBe(100);
    expect(stand.relay).toHaveBeenCalledOnce();
  });

  it("rejects with the pass's failure", async () => {
    const { container } = setup(async () => {
      throw new Error("store down");
    });
    await expect(relayOutbox(container)).rejects.toThrow("store down");
  });
});

/** Noon on the day the rows are written; the clock the relay reads starts here. */
const NOON = new Date(Date.UTC(2026, 11, 9, 12));

/** The event id of the row: the message id Queues carries and the key the consumer's inbox claims. */
const EVENT_ID = "evt_01jf0b2c3d4e5f6g7h8j9k0m1n";

/**
 * The Cloudflare Queues producer as the relay reaches it through the broker port: each send recorded by topic, as
 * `CloudflareQueuesBrokerPublisherDriver` sends `{ id, body }` to the producer bound for the topic, and a switch that
 * makes every send reject, as an unavailable Queues producer does.
 */
class QueuesBroker extends Driver(BrokerPublisher) {
  /** Every message sent, by topic, in order (redeliveries included). */
  readonly sent = new Map<string, BrokerMessage[]>();

  /** When set, every send rejects with this message. */
  refusing: string | undefined;

  /** Implements `BrokerPublisher.publish`: records the message, or rejects while refusing. */
  async publish(topic: string, message: BrokerMessage): Promise<void> {
    if (this.refusing !== undefined) throw new TypeError(this.refusing);
    this.sent.set(topic, [...(this.sent.get(topic) ?? []), message]);
  }
}

/** An event row the producer wrote in its own transaction, due at noon. */
function row(): OutboxMessage {
  return {
    id: EVENT_ID,
    kind: MessageKind.Event,
    type: "billing.invoice.paid.v1",
    data: { invoiceId: "inv_1" },
    meta: { correlationId: "call-1" },
    occurredAt: NOON,
    attempts: 0,
    availableAt: NOON,
  };
}

/**
 * The Workers event path: a container binding the real relay over the memory outbox, publishing through the broker
 * driver (what `outbox.publisher: broker` selects) to the recording Queues broker, and a clock the test moves.
 */
function workersEventPath() {
  const clock = new ManualClock();
  clock.time = NOON.getTime();
  const store = new MemoryOutboxDriver();
  const queues = new QueuesBroker();
  // The stand-in database runs each unit of work as it is; the memory stores need no transaction.
  const database = {
    transaction: async <T>(work: () => Promise<T>) => work(),
    withScope: async <T>(_scope: unknown, work: () => Promise<T>) => work(),
  } as unknown as Database;
  const relay = new OutboxRelayService(
    store,
    new MemoryChangeFeedDriver(),
    new BrokerEventPublisherDriver(queues),
    new Locks(new MemoryLockDriver(clock), clock),
    database,
    clock,
    buildConfig(OutboxConfig, { values: { publisher: "broker" } }),
  );
  // The invocation's container: the relay and the clock, nothing else (no logger, no change consumer).
  const container = {
    has: (type: AnyClass) => type === OutboxRelayService || type === Clock,
    get: (type: AnyClass) => (type === Clock ? clock : relay),
  } as unknown as Container;
  return { clock, store, queues, container };
}

describe("relayOutbox on the Workers event path (STA-3846)", () => {
  const identity = { service: "billing", publishes: ["billing.invoice.paid.v1"] };

  it("enqueues a due outbox row once, keyed by its event id, and deletes the row", async () => {
    const { store, queues, container } = workersEventPath();
    await store.write([row()]);
    await expect(relayOutbox(container, identity)).resolves.toBe(1);
    const sent = queues.sent.get("billing.invoice.paid.v1") ?? [];
    expect(sent).toHaveLength(1);
    // The message id is the event id: the idempotency key the consumer's inbox claims.
    expect(sent[0]?.id).toBe(EVENT_ID);
    expect(sent[0]?.body).toMatchObject({
      id: EVENT_ID,
      type: "billing.invoice.paid.v1",
      occurredAt: NOON.toISOString(),
      data: { invoiceId: "inv_1" },
      producer: "billing",
    });
    expect(store.stored()).toEqual([]);
    // The next firing finds nothing due, so nothing is enqueued twice.
    await expect(relayOutbox(container, identity)).resolves.toBe(0);
    expect(queues.sent.get("billing.invoice.paid.v1")).toHaveLength(1);
  });

  it("leaves a row the broker refuses in the outbox, and enqueues it under the same id after its backoff", async () => {
    const { clock, store, queues, container } = workersEventPath();
    await store.write([row()]);
    queues.refusing = "Queues unavailable";
    // The failed row is handled (rescheduled), and the firing's next pass finds it not yet due.
    await expect(relayOutbox(container, identity)).resolves.toBe(1);
    expect(queues.sent.size).toBe(0);
    const [kept] = store.stored();
    expect(kept).toMatchObject({
      id: EVENT_ID,
      attempts: 1,
      lastError: { message: "Queues unavailable" },
    });
    const due = kept?.availableAt.getTime() ?? 0;
    expect(due).toBeGreaterThan(NOON.getTime());
    // Queues is back, but the row waits out its backoff: a firing before it sends nothing.
    queues.refusing = undefined;
    await expect(relayOutbox(container, identity)).resolves.toBe(0);
    expect(queues.sent.size).toBe(0);
    // The first firing after it enqueues the row with the same idempotency key, and deletes it.
    clock.time = due;
    await expect(relayOutbox(container, identity)).resolves.toBe(1);
    expect(queues.sent.get("billing.invoice.paid.v1")?.map((message) => message.id)).toEqual([
      EVENT_ID,
    ]);
    expect(store.stored()).toEqual([]);
  });
});
