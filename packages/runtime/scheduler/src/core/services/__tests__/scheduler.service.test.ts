/**
 * Stackra file contract:
 * Purpose: unit tests of `SchedulerService`: a tick pushes a platform cron once and a per-scope cron once per listed
 *          scope with its input; a second tick of the minute pushes nothing; a unique job that waits is not pushed
 *          again; missed runs are caught up within the window under each `Misfire` policy; one runner holds a tick;
 *          stored schedules run in their scope and time zone, never before they were made, are refused when invalid,
 *          skipped when their action is unknown, and deleted only from their scope; `run` ticks at once, logs a
 *          failed tick, and stops on abort; `fire` pushes one run of a cron action (per scope too) for its Encore
 *          CronJob once per slot (a retry in the slot, an overlapping firing, or a tick of it, pushes nothing
 *          again; given an instant, as a Cron Trigger's dispatch passes its scheduled time, it fires that instant's
 *          slot), and `tick({ crons: false })` leaves the crons of actions to theirs. Across owners the lock covers
 *          only the claim and the watermark advance: each owner's runs are pushed after it, in a `requiresNew`
 *          transaction in the owner's isolation (a schedule's claimed owner, a cron scope's own); an owned schedule with
 *          no isolation bound or one that does not load fails the tick after the other pushes. Heartbeats: with a
 *          `HeartbeatService` bound a tick beats each cron whose runs it pushed (its CronJob id) and
 *          `scheduler-schedules`, a held tick beats nothing, a cron whose push failed beats nothing and the tick then
 *          skips its own beat, and `fire` beats its cron after its pushes, never after a failed one.
 * Boundary: test only; the real queue service, `Locks` and memory drivers on a clock the test moves. The job registry
 *           is process-wide, so every tick here evaluates the crons registered at the top of this file.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0148 (decisions 4 and 5); ADR 0078 (decision 6); ADR 0103 (decision 4); ADR
 *                     0239 (2026-11-07 amendment, decision 5); ADR 0184 (decision 4).
 */
import { Action } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import type { AnyClass, Container } from "@stackra/container";
import { ActorKind, Clock, Duration, Logger } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import {
  HeartbeatConfig,
  HeartbeatService,
  MemoryQueueDriver,
  QueueService,
  registerJobs,
} from "@stackra/queue";
import type { QueuedJob } from "@stackra/queue/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SchedulerConfig } from "#config/scheduler.config";
import { Misfire } from "#contracts/index";
import { MemoryCronScopesDriver } from "#core/drivers/memory-cron-scopes.driver";
import { MemoryScheduleDriver } from "#core/drivers/memory-schedule.driver";
import { InvalidCronError } from "#core/errors/invalid-cron.error";
import { InvalidTimeZoneError } from "#core/errors/invalid-time-zone.error";
import { ScheduleClaimNotLoadedError } from "#core/errors/schedule-claim-not-loaded.error";
import { ScheduleRowIsolationMissingError } from "#core/errors/schedule-row-isolation-missing.error";
import { registerScheduledJobs } from "#core/functions/register-scheduled-jobs.function";
import { SchedulerService } from "#core/services/scheduler.service";
import type { TickResult } from "#core/types/tick-result.type";

class ExpireUnpaidOrdersAction extends Action({
  key: "order.expire_unpaid",
  actors: [ActorKind.System],
  job: {
    queue: "maintenance",
    unique: true,
    cron: { schedule: "*/5 * * * *", perScope: true, input: { batchSize: 100 } },
  },
}) {
  async handle(_input: { batchSize: number }): Promise<void> {}
}

class PurgeEntriesAction extends Action({
  key: "entry.purge",
  actors: [ActorKind.System],
  job: { queue: "maintenance", cron: { schedule: "0 * * * *" } },
}) {
  async handle(_input: object): Promise<void> {}
}

class SendDigestAction extends Action({
  key: "digest.send",
  actors: [ActorKind.System],
  job: { queue: "default" },
}) {
  async handle(_input: { audience?: string }): Promise<void> {}
}

class PlaceOrderAction extends Action({
  key: "order.place",
  actors: [ActorKind.User],
}) {
  async handle(_input: { sku: string }): Promise<void> {}
}

const ROWS = [
  { type: ExpireUnpaidOrdersAction, key: "orders.order.expire_unpaid@1" },
  { type: PurgeEntriesAction, key: "access_log.entry.purge@1" },
  { type: SendDigestAction, key: "digests.digest.send@1" },
];
registerJobs(ROWS);
registerScheduledJobs(ROWS);

const acme: ScopeRef = { id: "scp_acme", path: "platform.acme" };

const globex: ScopeRef = { id: "scp_globex", path: "platform.globex" };

/** An instant on 24 October 2026, UTC. */
const at = (time: string): Date => new Date(`2026-10-24T${time}Z`);

/** Far enough ahead that every stored job is due. */
const FAR = new Date(Date.UTC(2027, 0, 1));

/** A clock the test moves. */
class MovableClock extends Clock {
  at = at("12:00:30").getTime();

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that keeps its errors. */
class RecordingLogger extends Logger {
  readonly errors: {
    readonly event: string;
    readonly fields: Readonly<Record<string, unknown>> | undefined;
  }[] = [];

  debug(): void {}

  info(): void {}

  warn(): void {}

  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.errors.push({ event, fields });
  }
}

/** A container binding `bound`. */
const containerOf = (bound: readonly (readonly [AnyClass, object])[]): Container => {
  const map = new Map<unknown, object>(bound);
  return {
    has: (token: unknown) => map.has(token),
    get: (token: unknown) => map.get(token),
  } as unknown as Container;
};

/** An isolation that records each unit's actor and scope and runs it. */
class RecordingIsolation {
  readonly runs: [Actor, unknown][] = [];

  run<T>(actor: Actor, scope: unknown, work: () => Promise<T>): Promise<T> {
    this.runs.push([actor, scope]);
    return work();
  }
}

/** A memory driver whose claims of the schedules in `owners` name that owner, as the Postgres driver does. */
function ownedDriver(owners: Readonly<Record<string, string>>): MemoryScheduleDriver {
  const driver = new MemoryScheduleDriver();
  const claim = driver.claim.bind(driver);
  driver.claim = async () =>
    (await claim()).map((one) =>
      owners[one.id] === undefined ? one : { ...one, ownerId: owners[one.id] as never },
    );
  return driver;
}

/** A scheduler over memory drivers, with `values` as its configuration and `scopes` as the per-scope cron scopes. */
function setup(
  values: {
    readonly misfire?: Misfire;
    readonly catchUpWindow?: Duration;
    readonly namespace?: string;
  } = {},
  scopes: readonly ScopeRef[] = [],
  bound: readonly (readonly [AnyClass, object])[] = [],
  driver: MemoryScheduleDriver = new MemoryScheduleDriver(),
) {
  const clock = new MovableClock();
  const jobs = new MemoryQueueDriver();
  const locks = new Locks(new MemoryLockDriver(clock), clock);
  const cronScopes = new MemoryCronScopesDriver();
  cronScopes.scopes = scopes;
  const logger = new RecordingLogger();
  const scheduler = new SchedulerService(
    new QueueService(jobs, clock),
    locks,
    driver,
    cronScopes,
    clock,
    buildConfig(SchedulerConfig, { values }),
    logger,
    containerOf(bound),
  );
  return { clock, jobs, locks, driver, logger, scheduler };
}

/** Every job stored, in the order it was pushed; reserving them, so call it last. */
async function stored(jobs: MemoryQueueDriver): Promise<readonly QueuedJob[]> {
  const found: QueuedJob[] = [];
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- reserves one job after another until none is left
    const claim = await jobs.reserve(undefined, FAR);
    // oxlint-disable-next-line no-await-in-loop -- see above
    const job = claim === undefined ? undefined : await jobs.load(claim.id);
    if (job === undefined) return found;
    found.push(job);
  }
}

describe(SchedulerService, () => {
  it("pushes a platform cron's run once, in its minute, with an empty input", async () => {
    const { scheduler, jobs } = setup();
    await expect(scheduler.tick(at("12:00:30"))).resolves.toEqual({
      ran: true,
      pushed: 1,
      skipped: [],
    });
    const [job] = await stored(jobs);
    expect(job?.key).toBe("access_log.entry.purge@1");
    expect(job?.queue).toBe("maintenance");
    expect(job?.input).toEqual({});
    expect(job?.scope).toBeUndefined();
  });

  it("fans a per-scope cron out over CronScopes, with its input", async () => {
    const { scheduler, jobs } = setup({}, [acme, globex]);
    expect((await scheduler.tick(at("12:00:30"))).pushed).toBe(3);
    const expiring = (await stored(jobs)).filter(
      (job) => job.key === "orders.order.expire_unpaid@1",
    );
    // The fair queue hands scopes out in turn, so the order is the queue's, not the scheduler's.
    const fired = expiring.map((job) => [job.scope?.id, job.input]);
    expect(fired).toHaveLength(2);
    expect(fired).toEqual(
      expect.arrayContaining([
        ["scp_acme", { batchSize: 100 }],
        ["scp_globex", { batchSize: 100 }],
      ]),
    );
  });

  it("pushes nothing on a second tick of the same minute and moves each cron's watermark", async () => {
    const { scheduler, driver } = setup();
    await scheduler.tick(at("12:00:30"));
    expect((await scheduler.tick(at("12:00:50"))).pushed).toBe(0);
    const marks = await driver.watermarks();
    expect(marks.get("access_log.entry.purge@1")).toEqual(at("12:00:50"));
    expect(marks.get("orders.order.expire_unpaid@1")).toEqual(at("12:00:50"));
    expect(marks.has("digests.digest.send@1")).toBe(false);
  });

  it("does not count a unique job of a scope that still waits", async () => {
    const { scheduler } = setup({}, [acme]);
    expect((await scheduler.tick(at("12:00:30"))).pushed).toBe(2);
    expect((await scheduler.tick(at("12:05:30"))).pushed).toBe(0);
  });

  it("catches up each missed run, never further back than the window", async () => {
    const wide = setup({ catchUpWindow: Duration.hours(3) });
    await wide.scheduler.tick(at("10:00:30"));
    expect((await wide.scheduler.tick(at("15:00:30"))).pushed).toBe(3);
    const narrow = setup();
    await narrow.scheduler.tick(at("10:00:30"));
    expect((await narrow.scheduler.tick(at("15:00:30"))).pushed).toBe(1);
  });

  it("pushes one job for every missed run together under Misfire.Once", async () => {
    const { scheduler } = setup({ misfire: Misfire.Once, catchUpWindow: Duration.hours(3) });
    await scheduler.tick(at("10:00:30"));
    expect((await scheduler.tick(at("15:00:30"))).pushed).toBe(1);
  });

  it("keeps only a run of the current minute under Misfire.Skip", async () => {
    const { scheduler } = setup({ misfire: Misfire.Skip, catchUpWindow: Duration.hours(3) });
    await scheduler.tick(at("10:00:30"));
    expect((await scheduler.tick(at("13:00:30"))).pushed).toBe(1);
    expect((await scheduler.tick(at("14:01:30"))).pushed).toBe(0);
  });

  it("does nothing while another runner holds the tick", async () => {
    const { scheduler, locks } = setup();
    let inner: TickResult | undefined;
    await locks.tryWith("scheduler:tick", Duration.minutes(1), async () => {
      inner = await scheduler.tick(at("12:00:30"));
    });
    expect(inner).toEqual({ ran: false, pushed: 0, skipped: [] });
  });

  it("stores a schedule in its scope with the defaults", async () => {
    const { scheduler, clock } = setup({ misfire: Misfire.Once });
    const schedule = await scheduler.schedule(SendDigestAction, {
      scope: acme,
      cron: " 0 16 * * * ",
    });
    expect(schedule).toMatchObject({
      scope: acme,
      key: "digests.digest.send@1",
      cron: "0 16 * * *",
      timeZone: "UTC",
      input: {},
      misfire: Misfire.Once,
    });
    expect(schedule.id).toMatch(/^sch_/);
    expect(schedule.createdAt).toEqual(clock.now());
    expect(await scheduler.schedules(acme)).toEqual([schedule]);
    expect(await scheduler.schedules(globex)).toEqual([]);
  });

  it("stamps a scoped run's job with the scheduler as its origin in that scope, and a platform run with none", async () => {
    const { scheduler, jobs, clock } = setup();
    clock.at = at("11:00:00").getTime();
    await scheduler.schedule(SendDigestAction, {
      scope: acme,
      cron: "0 16 * * *",
      timeZone: "Asia/Dubai",
    });
    await scheduler.tick(at("12:00:30"));
    const all = await stored(jobs);
    const digest = all.find((job) => job.key === "digests.digest.send@1");
    expect(digest?.origin).toEqual({ kind: "system", id: "sys_scheduler", scopeId: "scp_acme" });
    const platform = all.find((job) => job.scope === undefined);
    expect(platform?.origin).toBeUndefined();
  });

  it("pushes a schedule's runs in its scope and time zone", async () => {
    const { scheduler, jobs, clock } = setup();
    clock.at = at("11:00:00").getTime();
    await scheduler.schedule(SendDigestAction, {
      scope: acme,
      cron: "0 16 * * *",
      timeZone: "Asia/Dubai",
      input: { audience: "buyers" },
    });
    const result = await scheduler.tick(at("12:00:30"));
    expect(result.skipped).toEqual([]);
    const digests = (await stored(jobs)).filter((job) => job.key === "digests.digest.send@1");
    expect(digests.map((job) => [job.scope?.id, job.input])).toEqual([
      ["scp_acme", { audience: "buyers" }],
    ]);
  });

  it("pushes no run from before a schedule was made", async () => {
    const { scheduler, jobs, clock } = setup();
    clock.at = at("12:00:10").getTime();
    await scheduler.schedule(SendDigestAction, { scope: acme, cron: "0 12 * * *" });
    await scheduler.tick(at("12:00:30"));
    expect((await stored(jobs)).some((job) => job.key === "digests.digest.send@1")).toBe(false);
  });

  it("skips a schedule whose action this process does not know, keeping its watermark", async () => {
    const { scheduler, driver } = setup();
    await driver.add({
      id: "sch_gone",
      scope: acme,
      key: "gone.thing.run@1",
      cron: "* * * * *",
      timeZone: "UTC",
      input: {},
      misfire: Misfire.CatchUp,
      createdAt: at("11:00:00"),
    });
    expect((await scheduler.tick(at("12:00:30"))).skipped).toEqual(["sch_gone"]);
    expect((await driver.watermarks()).has("sch_gone")).toBe(false);
  });

  it("takes its member's own tick lock with a namespace, so another member's tick never blocks it (R4-M3)", async () => {
    const { scheduler, locks } = setup({ namespace: "digest" });
    let inner: TickResult | undefined;
    // another member (or a platform-wide runner) holds its own tick in the same lock store
    await locks.tryWith("scheduler:tick:example", Duration.minutes(1), async () => {
      await locks.tryWith("scheduler:tick", Duration.minutes(1), async () => {
        inner = await scheduler.tick(at("12:00:30"));
      });
    });
    expect(inner?.ran).toBe(true);
    // and two runners of the same member still let one through
    let same: TickResult | undefined;
    await locks.tryWith("scheduler:tick:digest", Duration.minutes(1), async () => {
      same = await scheduler.tick(at("12:01:30"));
    });
    expect(same).toEqual({ ran: false, pushed: 0, skipped: [] });
  });

  it("leaves another member's stored schedule to it with a namespace: not evaluated, not skipped (R4-M3)", async () => {
    const { scheduler, driver } = setup({ namespace: "digest" });
    await driver.add({
      id: "sch_other",
      scope: acme,
      key: "example.thing.run@1",
      cron: "* * * * *",
      timeZone: "UTC",
      input: {},
      misfire: Misfire.CatchUp,
      createdAt: at("11:00:00"),
    });
    expect(await scheduler.tick(at("12:00:30"))).toMatchObject({ ran: true, skipped: [] });
    expect((await driver.watermarks()).has("sch_other")).toBe(false);
  });

  it("refuses an unregistered action, a bad cron and an unknown time zone", async () => {
    const { scheduler } = setup();
    await expect(
      scheduler.schedule(PlaceOrderAction, { scope: acme, cron: "* * * * *" }),
    ).rejects.toThrow(TypeError);
    await expect(
      scheduler.schedule(SendDigestAction, { scope: acme, cron: "* * *" }),
    ).rejects.toThrow(InvalidCronError);
    await expect(
      scheduler.schedule(SendDigestAction, {
        scope: acme,
        cron: "* * * * *",
        timeZone: "Mars/Olympus",
      }),
    ).rejects.toThrow(InvalidTimeZoneError);
  });

  it("unschedules only from the schedule's own scope", async () => {
    const { scheduler } = setup();
    const { id } = await scheduler.schedule(SendDigestAction, { scope: acme, cron: "0 8 * * *" });
    await expect(scheduler.unschedule(globex, id)).resolves.toBe(false);
    await expect(scheduler.unschedule(acme, id)).resolves.toBe(true);
    expect(await scheduler.schedules(acme)).toEqual([]);
  });

  it("runs a tick at once and stops when the signal aborts", async () => {
    const { scheduler } = setup();
    const tick = vi.spyOn(scheduler, "tick");
    const controller = new AbortController();
    const running = scheduler.run({ signal: controller.signal });
    await vi.waitFor(() => expect(tick).toHaveBeenCalledTimes(1));
    controller.abort();
    await expect(running).resolves.toBeUndefined();
  });

  it("logs a failed tick and keeps running", async () => {
    const { scheduler, driver, logger } = setup();
    vi.spyOn(driver, "watermarks").mockRejectedValueOnce(new Error("store down"));
    const controller = new AbortController();
    const running = scheduler.run({ signal: controller.signal });
    await vi.waitFor(() => expect(logger.errors).toHaveLength(1));
    controller.abort();
    await running;
    expect(logger.errors[0]?.event).toBe("scheduler.tick_failed");
  });
});

describe("SchedulerService.fire and tick({ crons: false })", () => {
  it("fires one run of a platform cron action at once", async () => {
    const { jobs, scheduler } = setup();
    await expect(scheduler.fire("access_log.entry.purge@1")).resolves.toBe(1);
    expect((await stored(jobs)).map((job) => job.key)).toEqual(["access_log.entry.purge@1"]);
  });

  it("fires a per-scope cron once per scope, with its input", async () => {
    const { jobs, scheduler } = setup({}, [acme, globex]);
    await expect(scheduler.fire("orders.order.expire_unpaid@1")).resolves.toBe(2);
    // The fair queue hands scopes out in turn, so the order is the queue's, not the scheduler's.
    const fired = (await stored(jobs)).map((job) => [job.scope?.id, job.input]);
    expect(fired).toHaveLength(2);
    expect(fired).toEqual(
      expect.arrayContaining([
        ["scp_acme", { batchSize: 100 }],
        ["scp_globex", { batchSize: 100 }],
      ]),
    );
  });

  it("pushes a cron's slot once when Encore retries it, and the next slot again", async () => {
    const { jobs, scheduler, clock } = setup();
    // 12:00:30, then a retry at 12:20: both in the hourly cron's 12:00 slot
    await expect(scheduler.fire("access_log.entry.purge@1")).resolves.toBe(1);
    clock.at = at("12:20:00").getTime();
    await expect(scheduler.fire("access_log.entry.purge@1")).resolves.toBe(0);
    clock.at = at("13:00:10").getTime();
    await expect(scheduler.fire("access_log.entry.purge@1")).resolves.toBe(1);
    expect(await stored(jobs)).toHaveLength(2);
  });

  it("shares each slot with a tick: a fire and a tick of one slot push one run", async () => {
    const { jobs, scheduler } = setup({}, [acme]);
    await expect(scheduler.fire("orders.order.expire_unpaid@1")).resolves.toBe(1);
    // the tick evaluates the same crons at 12:00: the purge is new, the per-scope expiry already fired
    expect((await scheduler.tick(at("12:00:30"))).pushed).toBe(1);
    expect((await stored(jobs)).map((job) => job.key).sort()).toEqual([
      "access_log.entry.purge@1",
      "orders.order.expire_unpaid@1",
    ]);
  });

  it("fires the slot of the instant it is given, not the clock's (a late Cron Trigger firing)", async () => {
    const { jobs, scheduler, clock } = setup();
    // the clock is already in the 13:00 slot; the firing was scheduled for 12:00
    clock.at = at("13:00:10").getTime();
    await expect(scheduler.fire("access_log.entry.purge@1", at("12:00:00"))).resolves.toBe(1);
    // the 13:00 firing still fires its own slot, and a repeat of the 12:00 one pushes nothing
    await expect(scheduler.fire("access_log.entry.purge@1", at("13:00:00"))).resolves.toBe(1);
    await expect(scheduler.fire("access_log.entry.purge@1", at("12:00:00"))).resolves.toBe(0);
    expect(await stored(jobs)).toHaveLength(2);
  });

  it("pushes a slot once when two firings of it overlap", async () => {
    // the purge is not a unique job, so only the fire record can drop the second push
    const { jobs, scheduler } = setup();
    const fired = await Promise.all([
      scheduler.fire("access_log.entry.purge@1", at("12:00:00")),
      scheduler.fire("access_log.entry.purge@1", at("12:00:00")),
    ]);
    expect(fired[0] + fired[1]).toBe(1);
    expect(await stored(jobs)).toHaveLength(1);
  });

  it("refuses a key that is not a registered cron action", async () => {
    const { scheduler } = setup();
    await expect(scheduler.fire("digests.digest.send@1")).rejects.toThrow(TypeError);
    await expect(scheduler.fire("nope@1")).rejects.toThrow(TypeError);
  });

  it("leaves the crons of actions to their CronJobs when told to", async () => {
    const { clock, jobs, scheduler } = setup({}, [acme]);
    clock.at = at("13:00:10").getTime();
    const result = await scheduler.tick(undefined, { crons: false });
    expect(result).toEqual({ ran: true, pushed: 0, skipped: [] });
    expect(await stored(jobs)).toEqual([]);
  });
});

/** Stores a digest schedule `id` in `scope`, made at 11:00, that runs at noon UTC. */
const scheduleIn = (driver: MemoryScheduleDriver, id: `sch_${string}`, scope: ScopeRef) =>
  driver.add({
    id,
    scope,
    key: "digests.digest.send@1",
    cron: "0 12 * * *",
    timeZone: "UTC",
    input: { audience: id },
    misfire: Misfire.CatchUp,
    createdAt: at("11:00:00"),
  });

describe("SchedulerService across owners", () => {
  it("claims under the lock, then pushes each owner's runs after it, each in its own transaction", async () => {
    const isolation = new RecordingIsolation();
    const driver = ownedDriver({ sch_acme: "scp_acme" });
    const { scheduler, jobs, locks } = setup({}, [globex], [[CallIsolation, isolation]], driver);
    await scheduleIn(driver, "sch_acme", acme);
    const transaction = vi.spyOn(driver, "transaction");
    const held: boolean[] = [];
    const push = jobs.push.bind(jobs);
    jobs.push = async (job) => {
      // the lock covers only the claim and the watermark advance: a second runner could take it now
      held.push(!(await locks.tryWith("scheduler:tick", Duration.minutes(1), async () => {})));
      return push(job);
    };
    // the platform purge cron, the per-scope cron in globex, and acme's schedule: one transaction each
    expect(await scheduler.tick(at("12:00:30"))).toMatchObject({ ran: true, pushed: 3 });
    expect(held).toEqual([false, false, false]);
    expect(transaction).toHaveBeenCalledTimes(3);
    expect(isolation.runs).toEqual(
      expect.arrayContaining([
        [{ kind: ActorKind.System, id: "sys_scheduler" }, undefined],
        [{ kind: ActorKind.System, id: "sys_scheduler", scopeId: "scp_globex" }, globex],
        [{ kind: ActorKind.System, id: "sys_scheduler", scopeId: "scp_acme" }, undefined],
      ]),
    );
    const digest = (await stored(jobs)).find((job) => job.key === "digests.digest.send@1");
    expect(digest).toMatchObject({ scope: acme, input: { audience: "sch_acme" } });
  });

  it("refuses an owned schedule with no isolation bound after pushing the others, keeping its watermark", async () => {
    const driver = ownedDriver({ sch_acme: "scp_acme" });
    const { scheduler, jobs } = setup({}, [], [], driver);
    await scheduleIn(driver, "sch_acme", acme);
    await scheduleIn(driver, "sch_platform", { id: "scp_root", path: "platform" });
    await expect(scheduler.tick(at("12:00:30"))).rejects.toBeInstanceOf(
      ScheduleRowIsolationMissingError,
    );
    const keys = (await stored(jobs)).map((job) => job.input);
    expect(keys).toEqual(expect.arrayContaining([{ audience: "sch_platform" }]));
    expect(keys).not.toContainEqual({ audience: "sch_acme" });
    const marks = await driver.watermarks();
    expect(marks.has("sch_acme")).toBe(false);
    expect(marks.get("sch_platform")).toEqual(at("12:00:30"));
  });

  it("pushes each fire exactly once when a tick dies after its pushes and before its watermark moves", async () => {
    const driver = new MemoryScheduleDriver();
    const { scheduler, jobs } = setup({}, [acme], [], driver);
    await scheduleIn(driver, "sch_acme", acme);
    const advance = vi.spyOn(driver, "advance").mockRejectedValueOnce(new Error("crash"));
    await expect(scheduler.tick(at("12:00:30"))).rejects.toThrow("crash");
    // the platform purge cron, the per-scope cron in acme, and acme's schedule were pushed; no watermark moved
    expect((await driver.watermarks()).size).toBe(0);
    expect(await scheduler.tick(at("12:00:50"))).toMatchObject({ ran: true, pushed: 0 });
    expect(advance).toHaveBeenCalledTimes(2);
    const keys = (await stored(jobs)).map((job) => job.key).sort();
    expect(keys).toEqual([
      "access_log.entry.purge@1",
      "digests.digest.send@1",
      "orders.order.expire_unpaid@1",
    ]);
  });

  it("pushes a fire once even when its first job finished before the next tick", async () => {
    const driver = new MemoryScheduleDriver();
    const { scheduler, jobs } = setup({}, [], [], driver);
    await scheduleIn(driver, "sch_acme", acme);
    vi.spyOn(driver, "advance").mockRejectedValueOnce(new Error("crash"));
    await expect(scheduler.tick(at("12:00:30"))).rejects.toThrow("crash");
    // the worker ran and removed every job: nothing live holds a unique key any more
    const first = await stored(jobs);
    expect(first).toHaveLength(2);
    for (const job of first) await jobs.remove(job.id);
    expect(await scheduler.tick(at("12:00:50"))).toMatchObject({ pushed: 0 });
    expect(await stored(jobs)).toEqual([]);
  });

  it("fails the tick on a claimed schedule that does not load in its owner", async () => {
    const driver = new MemoryScheduleDriver();
    const { scheduler } = setup({}, [], [[CallIsolation, new RecordingIsolation()]], driver);
    await scheduleIn(driver, "sch_acme", acme);
    driver.load = async () => undefined;
    await expect(scheduler.tick(at("12:00:30"))).rejects.toBeInstanceOf(
      ScheduleClaimNotLoadedError,
    );
  });

  it("fires a per-scope cron in each scope's own isolation and transaction", async () => {
    const isolation = new RecordingIsolation();
    const driver = new MemoryScheduleDriver();
    const transaction = vi.spyOn(driver, "transaction");
    const { scheduler } = setup({}, [acme, globex], [[CallIsolation, isolation]], driver);
    await expect(scheduler.fire("orders.order.expire_unpaid@1")).resolves.toBe(2);
    expect(isolation.runs.map(([actor, scope]) => [actor.scopeId, scope])).toEqual([
      ["scp_acme", acme],
      ["scp_globex", globex],
    ]);
    expect(transaction).toHaveBeenCalledTimes(2);
  });
});

/** A heartbeat sender that records each beat instead of sending it. */
class RecordingHeartbeats extends HeartbeatService {
  readonly beats: string[] = [];

  constructor() {
    super(buildConfig(HeartbeatConfig), new MovableClock(), new RecordingLogger());
  }

  override async beat(name: string): Promise<void> {
    this.beats.push(name);
  }
}

describe("SchedulerService heartbeats", () => {
  it("beats each cron whose runs a tick pushed, then the tick itself", async () => {
    const heartbeats = new RecordingHeartbeats();
    const { scheduler } = setup({}, [acme], [[HeartbeatService, heartbeats]]);
    await scheduler.tick(at("12:00:30"));
    expect(heartbeats.beats).toEqual([
      "orders-order-expire-unpaid-1",
      "access-log-entry-purge-1",
      "scheduler-schedules",
    ]);
    // 12:01: neither cron is due, so only the tick beats.
    heartbeats.beats.length = 0;
    await scheduler.tick(at("12:01:30"));
    expect(heartbeats.beats).toEqual(["scheduler-schedules"]);
  });

  it("beats only the tick when the crons are left to their CronJobs", async () => {
    const heartbeats = new RecordingHeartbeats();
    const { scheduler } = setup({}, [], [[HeartbeatService, heartbeats]]);
    await scheduler.tick(at("12:00:30"), { crons: false });
    expect(heartbeats.beats).toEqual(["scheduler-schedules"]);
  });

  it("beats nothing while another runner holds the tick", async () => {
    const heartbeats = new RecordingHeartbeats();
    const { scheduler, locks } = setup({}, [], [[HeartbeatService, heartbeats]]);
    await locks.tryWith("scheduler:tick", Duration.minutes(1), async () => {
      expect((await scheduler.tick(at("12:00:30"))).ran).toBe(false);
    });
    expect(heartbeats.beats).toEqual([]);
  });

  it("beats no cron whose push failed, and then not the tick", async () => {
    const heartbeats = new RecordingHeartbeats();
    const { scheduler, jobs } = setup({}, [], [[HeartbeatService, heartbeats]]);
    const push = jobs.push.bind(jobs);
    vi.spyOn(jobs, "push").mockImplementation(async (job) => {
      if (job.key === "access_log.entry.purge@1") throw new Error("store down");
      return push(job);
    });
    await expect(scheduler.tick(at("12:00:30"))).rejects.toThrow("store down");
    expect(heartbeats.beats).toEqual(["orders-order-expire-unpaid-1"]);
  });

  it("fires a cron and then beats it, but not after a failed push", async () => {
    const heartbeats = new RecordingHeartbeats();
    const { scheduler, jobs, clock } = setup({}, [], [[HeartbeatService, heartbeats]]);
    clock.at = at("12:00:30").getTime();
    await expect(scheduler.fire("access_log.entry.purge@1")).resolves.toBe(1);
    expect(heartbeats.beats).toEqual(["access-log-entry-purge-1"]);
    vi.spyOn(jobs, "push").mockRejectedValue(new Error("store down"));
    clock.at = at("13:00:30").getTime();
    await expect(scheduler.fire("access_log.entry.purge@1")).rejects.toThrow("store down");
    expect(heartbeats.beats).toEqual(["access-log-entry-purge-1"]);
  });
});
