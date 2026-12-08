/**
 * Stackra file contract:
 * Purpose: unit tests of `startInProcessScheduler` (STA-3273): without `STACKRA_SCHEDULER=in-process` nothing starts
 *          and the tick never runs; with it, the loop waits for each minute boundary plus 50 ms, then ticks; a failed tick is
 *          reported and the loop goes on; `stop` ends it. Two replicas, each with its own `SchedulerService` and its
 *          own in-process loop over one shared lock store, schedule store and queue (what Postgres is on a host),
 *          tick the same minutes and push each cron run exactly once.
 * Boundary: test only; the real queue service, `Locks` and memory drivers on a clock the test moves; no real timer.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0148 (decisions 4 and 5); the 2026-12-04 loop 1 plan, step 10, item A3.
 */
import { Action } from "@stackra/actions";
import { buildConfig } from "@stackra/config";
import type { Container } from "@stackra/container";
import { ActorKind, Clock, Logger } from "@stackra/contracts";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import { MemoryQueueDriver, QueueService, registerJobs } from "@stackra/queue";
import { describe, expect, it } from "@stackra/testing";

import { SchedulerConfig } from "#config/scheduler.config";
import { MemoryCronScopesDriver } from "#core/drivers/memory-cron-scopes.driver";
import { MemoryScheduleDriver } from "#core/drivers/memory-schedule.driver";
import { registerScheduledJobs } from "#core/functions/register-scheduled-jobs.function";
import { startInProcessScheduler } from "#core/functions/start-in-process-scheduler.function";
import { SchedulerService } from "#core/services/scheduler.service";

/** A cron action that runs every minute. */
class TickAction extends Action({
  key: "catalogue.publish_tick",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "* * * * *" } },
}) {
  async handle(_input: object): Promise<void> {}
}

const ROWS = [{ type: TickAction, key: "catalogue.catalogue.publish_tick@1" }];
registerJobs(ROWS);
registerScheduledJobs(ROWS);

/** The switch on. */
const ON = { STACKRA_SCHEDULER: "in-process" };

/** 24 October 2026, 12:00:30 UTC. */
const START = Date.UTC(2026, 9, 24, 12, 0, 30);

/** A clock the test moves. */
class MovableClock extends Clock {
  at = START;

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that drops everything. */
class QuietLogger extends Logger {
  debug(): void {}

  info(): void {}

  warn(): void {}

  error(): void {}
}

/** Lets pending promise work run. */
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/** A gate: a promise and the function that opens it. */
function gate(): { readonly opened: Promise<void>; readonly open: () => void } {
  const resolvers: (() => void)[] = [];
  const opened = new Promise<void>((resolve) => {
    resolvers.push(resolve);
  });
  return { opened, open: () => resolvers[0]?.() };
}

/**
 * Runs `count` replicas, each a `SchedulerService` with its own in-process loop, over one shared lock store, schedule
 * store and queue, through three minute boundaries in lockstep; returns how many runs they pushed in all.
 */
async function runReplicas(count: number): Promise<number> {
  const clock = new MovableClock();
  const lockStore = new MemoryLockDriver(clock);
  const schedules = new MemoryScheduleDriver();
  const jobs = new MemoryQueueDriver();
  const gates = [1, 2, 3].map(() => gate());
  const ticked = Array.from({ length: count }, () => 0);
  let pushed = 0;
  const loops = ticked.map((_, index) => {
    const service = new SchedulerService(
      new QueueService(jobs, clock),
      new Locks(lockStore, clock),
      schedules,
      new MemoryCronScopesDriver(),
      clock,
      buildConfig(SchedulerConfig, { values: {} }),
      new QuietLogger(),
      { has: () => false, get: () => undefined } as unknown as Container,
    );
    let waits = 0;
    const loop = startInProcessScheduler({
      env: ON,
      now: () => clock.at,
      wait: async () => {
        waits += 1;
        const current = gates[waits - 1];
        if (current === undefined) {
          loop.stop();
          return;
        }
        await current.opened;
      },
      tick: async () => {
        pushed += (await service.tick()).pushed;
        ticked[index] = (ticked[index] ?? 0) + 1;
      },
    });
    return loop;
  });
  for (const [minute, next] of gates.entries()) {
    clock.at = START - 30_000 + (minute + 1) * 60_000;
    next.open();
    // oxlint-disable-next-line no-await-in-loop -- each minute waits for every replica's tick of the minute before
    while (ticked.some((done) => done < minute + 1)) await settle();
  }
  await Promise.all(loops.map((loop) => loop.done));
  return pushed;
}

describe("startInProcessScheduler", () => {
  it("does nothing without the switch", async () => {
    let ticks = 0;
    const scheduler = startInProcessScheduler({
      env: { STACKRA_SCHEDULER: "cloud" },
      tick: async () => {
        ticks += 1;
      },
    });
    expect(scheduler.started).toBe(false);
    await scheduler.done;
    expect(ticks).toBe(0);
  });

  it("waits for each minute boundary, ticks, reports a failed tick and stops", async () => {
    let now = START;
    const waits: number[] = [];
    const errors: unknown[] = [];
    let ticks = 0;
    const scheduler = startInProcessScheduler({
      env: ON,
      now: () => now,
      wait: async (milliseconds) => {
        waits.push(milliseconds);
        now += milliseconds;
        if (waits.length === 3) scheduler.stop();
      },
      tick: async () => {
        ticks += 1;
        now += 1500;
        if (ticks === 1) throw new Error("database away");
      },
      onError: (error) => errors.push(error),
    });
    expect(scheduler.started).toBe(true);
    await scheduler.done;
    expect(waits).toEqual([30_050, 58_500, 58_500]);
    expect(ticks).toBe(2);
    expect(errors).toEqual([new Error("database away")]);
  });

  it("pushes each cron run once across two replicas sharing one store", async () => {
    const one = await runReplicas(1);
    const two = await runReplicas(2);
    expect(one).toBeGreaterThanOrEqual(3);
    expect(two).toBe(one);
  });
});
