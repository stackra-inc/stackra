/**
 * Stackra file contract:
 * Purpose: unit tests of `publishDueJobs`: it publishes every job left overdue by `sweepAfter` again, up to
 *          `sweepLimit`, each in its owner's isolation and logged as a warning, leaves a job not yet overdue alone, and
 *          answers 0 when the bound queue driver is not `cloudflare_queues`.
 * Boundary: test only; a map resolver, the `cloudflare_queues` driver over a stand-in database and a recording broker,
 *           a manual clock and a recording isolation.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0239 (2026-11-07 amendment, gaps A and C).
 */
import { CallIsolation } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { type AnyClass, type Container, Driver } from "@stackra/container";
import { type Actor, Clock, Duration, Logger, type PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { QueueConfig } from "#config/queue.config";
import { JobStatus, QueueDriver } from "#contracts/index";
import { QUEUE_LOG_EVENTS } from "#core/constants/queue-log-events.constant";
import { MemoryQueueDriver } from "#core/drivers/memory-queue.driver";
import { jobsTable } from "#worker/__tests__/fixtures/jobs-table.fixture";
import { RecordingBroker } from "#worker/__tests__/fixtures/recording-broker.fixture";
import { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";
import { publishDueJobs } from "#worker/functions/publish-due-jobs.function";

const NOON = Date.UTC(2026, 11, 6, 12);

/** A clock a test moves. */
class ManualClock extends Clock {
  time = NOON;

  now(): Date {
    return new Date(this.time);
  }
}

/** Records each warning. */
class RecordingLogger extends Logger {
  readonly warnings: string[] = [];

  debug(): void {}

  info(): void {}

  warn(event: string): void {
    this.warnings.push(event);
  }

  error(): void {}
}

/** Records each unit's actor. */
class RecordingIsolation extends Driver(CallIsolation) {
  readonly actors: Actor[] = [];

  run<T>(actor: Actor, _scope: unknown, work: () => Promise<T>): Promise<T> {
    this.actors.push(actor);
    return work();
  }
}

/** A container binding `entries`. */
function containerOf(entries: readonly (readonly [AnyClass, object])[]): Container {
  const bound = new Map<AnyClass, object>(entries);
  return {
    has: (type: AnyClass) => bound.has(type),
    get: <T extends object>(type: AnyClass<T>): T => bound.get(type) as T,
  } as unknown as Container;
}

/** The sweep's world with `count` jobs due at noon and `values` as `queue` config. */
async function setup(count: number, values: Record<string, unknown> = {}) {
  const table = jobsTable();
  const broker = new RecordingBroker(table.log);
  const clock = new ManualClock();
  // Runway values are partial (`sweepLimit` alone), read by the schema, so they are not typed as the field is.
  const config = buildConfig(QueueConfig, { values: values as never });
  const driver = new CloudflareQueuesQueueDriver(broker, table.database, clock, config);
  for (let index = 0; index < count; index += 1)
    await driver.push({
      id: `job_${index}` as PublicId<"job">,
      queue: "notes",
      key: "notes.note.index",
      input: {},
      status: JobStatus.Waiting,
      attempts: 0,
      runAt: clock.now(),
      lease: Duration.minutes(6),
    });
  broker.sent.splice(0);
  const isolation = new RecordingIsolation();
  const logger = new RecordingLogger();
  const container = containerOf([
    [QueueDriver, driver],
    [QueueConfig, config],
    [Clock, clock],
    [CallIsolation, isolation],
    [Logger, logger],
  ]);
  return { ...table, broker, clock, container, isolation, logger };
}

describe(publishDueJobs, () => {
  it("leaves a job alone until it is overdue by sweepAfter", async () => {
    const { container, clock, broker } = await setup(1);
    clock.time = NOON + 4 * 60_000;
    expect(await publishDueJobs(container)).toBe(0);
    expect(broker.sent).toEqual([]);
  });

  it("publishes the overdue jobs again, up to the limit, each in its owner and logged", async () => {
    const { container, clock, broker, isolation, logger, rows } = await setup(3, {
      cloudflareQueues: { sweepLimit: 2 },
    });
    clock.time = NOON + 5 * 60_000;
    expect(await publishDueJobs(container)).toBe(2);
    expect(broker.sent).toHaveLength(2);
    expect(isolation.actors).toHaveLength(2);
    expect(logger.warnings).toEqual([QUEUE_LOG_EVENTS.jobSwept, QUEUE_LOG_EVENTS.jobSwept]);
    expect([...rows.values()].filter((row) => row.status === "running")).toEqual([]);
    expect(await publishDueJobs(container)).toBe(1);
    expect(await publishDueJobs(container)).toBe(0);
  });

  it("answers 0 when the queue driver is not cloudflare_queues", async () => {
    const container = containerOf([
      [QueueDriver, new MemoryQueueDriver()],
      [QueueConfig, buildConfig(QueueConfig)],
      [Clock, new ManualClock()],
    ]);
    expect(await publishDueJobs(container)).toBe(0);
  });
});
