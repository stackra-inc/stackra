/**
 * Stackra file contract:
 * Purpose: unit tests of `dispatchScheduled`: a `tick` row ticks at the firing's scheduled time (with or without the
 *          cron actions), a `fire` row fires each key for that slot, a row with both runs the tick then the fires,
 *          named tasks run after them with the container and the scheduled time, an unplanned expression and a task
 *          with no handler are reported and skipped, a step that throws does not stop the others and is thrown once
 *          all ran (each failed step reported once, with its own error, and thrown marked so the runtime adds no second
 *          report, STA-3953), a late firing runs the slot it was scheduled for, and two firings of one minute push each run once
 *          on the real scheduler over memory drivers. The log line and metrics carry no input.
 * Boundary: test only. The scheduler is a recording double for the routing cases and the real `SchedulerService`
 *           over the memory queue, lock and schedule drivers for the slot cases; the container is a plain map.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (decisions 4 and 5).
 */
import { Action } from "@stackra/actions";
import { buildConfig } from "@stackra/config";
import type { AnyClass, Container } from "@stackra/container";
import { ActorKind, Clock, Logger, Metrics } from "@stackra/contracts";
import type { TraceAttributes } from "@stackra/contracts";
import { isReported, MemoryErrorReporterDriver, reportOnce } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import { MemoryQueueDriver, QueueService, registerJobs } from "@stackra/queue";
import type { QueuedJob } from "@stackra/queue/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SchedulerConfig } from "#config/scheduler.config";
import { MemoryCronScopesDriver } from "#core/drivers/memory-cron-scopes.driver";
import { MemoryScheduleDriver } from "#core/drivers/memory-schedule.driver";
import { registerScheduledJobs } from "#core/functions/register-scheduled-jobs.function";
import { SchedulerService } from "#core/services/scheduler.service";
import type { TickOptions } from "#core/types/tick-options.type";
import { CronTriggerTaskMissingError } from "#worker/errors/cron-trigger-task-missing.error";
import { CronTriggerUnplannedError } from "#worker/errors/cron-trigger-unplanned.error";
import { dispatchScheduled } from "#worker/functions/dispatch-scheduled.function";
import type { CronTriggerPlan } from "#worker/types/cron-trigger-plan.type";

class HourlyReportAction extends Action({
  key: "report.hourly",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "0 * * * *" } },
}) {
  async handle(_input: object): Promise<void> {}
}

class NightlyCleanupAction extends Action({
  key: "cleanup.nightly",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "0 2 * * *" } },
}) {
  async handle(_input: object): Promise<void> {}
}

const ROWS = [
  { type: HourlyReportAction, key: "reports.report.hourly@1" },
  { type: NightlyCleanupAction, key: "ops.cleanup.nightly@1" },
];
registerJobs(ROWS);
registerScheduledJobs(ROWS);

/** 02:00 UTC on 6 December 2026: a slot of both crons. */
const TWO_AM = Date.parse("2026-12-06T02:00:00.000Z");

/** A recording stand-in for `SchedulerService`. */
class RecordingScheduler {
  readonly calls: string[] = [];

  /** A key whose fire throws. */
  failFire: string | undefined;

  /** Whether the tick throws. */
  failTick = false;

  tick(at: Date, options: TickOptions = {}) {
    this.calls.push(`tick ${at.toISOString()} crons=${String(options.crons ?? true)}`);
    if (this.failTick) return Promise.reject(new Error("tick failed"));
    return Promise.resolve({ ran: true, pushed: 2, skipped: [] });
  }

  fire(key: string, at: Date) {
    this.calls.push(`fire ${key} ${at.toISOString()}`);
    if (key === this.failFire) return Promise.reject(new Error(`${key} failed`));
    return Promise.resolve(1);
  }
}

/** A logger that keeps every line. */
class RecordingLogger extends Logger {
  readonly lines: { readonly level: string; readonly event: string; readonly fields: unknown }[] =
    [];

  debug(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "debug", event, fields });
  }

  info(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "info", event, fields });
  }

  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "warn", event, fields });
  }

  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push({ level: "error", event, fields });
  }
}

/** Metrics that keep every counter and histogram. */
class RecordingMetrics extends Metrics {
  readonly counters: [string, number, TraceAttributes | undefined][] = [];

  readonly histograms: [string, TraceAttributes | undefined][] = [];

  counter(name: string, delta: number, attributes?: TraceAttributes): void {
    this.counters.push([name, delta, attributes]);
  }

  histogram(name: string, _value: number, attributes?: TraceAttributes): void {
    this.histograms.push([name, attributes]);
  }

  gauge(): void {}
}

/** A container binding `bound`. */
const containerOf = (bound: readonly (readonly [AnyClass, object])[]): Container => {
  const map = new Map<unknown, object>(bound);
  return {
    has: (token: unknown) => map.has(token),
    get: (token: unknown) => {
      const found = map.get(token);
      if (found === undefined) throw new Error(`unbound ${String(token)}`);
      return found;
    },
  } as unknown as Container;
};

/** A recording scheduler, logger, metrics and reporter in one container. */
function recording() {
  const scheduler = new RecordingScheduler();
  const logger = new RecordingLogger();
  const metrics = new RecordingMetrics();
  const reporter = new MemoryErrorReporterDriver();
  const container = containerOf([
    [SchedulerService, scheduler],
    [Logger, logger],
    [Metrics, metrics],
    [ErrorReporter, reporter],
  ]);
  return { scheduler, logger, metrics, reporter, container };
}

const PLAN: CronTriggerPlan = {
  "* * * * *": { tick: true, fire: [], tasks: ["relay", "workflows"] },
  "0 * * * *": { tick: false, fire: ["reports.report.hourly@1"] },
  "0 2 * * *": {
    tick: true,
    crons: false,
    fire: ["ops.cleanup.nightly@1", "reports.report.hourly@1"],
  },
};

describe("dispatchScheduled", () => {
  it("ticks at the firing's scheduled minute, with the crons of actions when the plan does not say otherwise", async () => {
    const { scheduler, container } = recording();
    await dispatchScheduled({ cron: "* * * * *", scheduledTime: TWO_AM }, container, PLAN, {
      relay: () => Promise.resolve(0),
      workflows: () => Promise.resolve(0),
    });
    expect(scheduler.calls).toEqual(["tick 2026-12-06T02:00:00.000Z crons=true"]);
  });

  it("fires each key of a fire row for the scheduled slot, and ticks nothing", async () => {
    const { scheduler, container } = recording();
    await dispatchScheduled({ cron: "0 * * * *", scheduledTime: TWO_AM }, container, PLAN);
    expect(scheduler.calls).toEqual(["fire reports.report.hourly@1 2026-12-06T02:00:00.000Z"]);
  });

  it("runs the tick, then each fire in order, for a row with both", async () => {
    const { scheduler, container } = recording();
    await dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, PLAN);
    expect(scheduler.calls).toEqual([
      "tick 2026-12-06T02:00:00.000Z crons=false",
      "fire ops.cleanup.nightly@1 2026-12-06T02:00:00.000Z",
      "fire reports.report.hourly@1 2026-12-06T02:00:00.000Z",
    ]);
  });

  it("runs the named tasks after the scheduler, with the container and the scheduled time", async () => {
    const { scheduler, container } = recording();
    const ran: string[] = [];
    await dispatchScheduled({ cron: "* * * * *", scheduledTime: TWO_AM }, container, PLAN, {
      relay: (bound, at) => {
        ran.push(`relay ${String(bound === container)} ${at.toISOString()}`);
        return Promise.resolve(3);
      },
      workflows: (_bound, at) => {
        ran.push(`workflows ${at.toISOString()}`);
        return Promise.resolve(0);
      },
    });
    expect(scheduler.calls).toHaveLength(1);
    expect(ran).toEqual([
      "relay true 2026-12-06T02:00:00.000Z",
      "workflows 2026-12-06T02:00:00.000Z",
    ]);
  });

  it("reports an expression the plan does not list and does nothing else", async () => {
    const { scheduler, logger, metrics, reporter, container } = recording();
    await expect(
      dispatchScheduled({ cron: "0 3 * * *", scheduledTime: TWO_AM }, container, PLAN),
    ).resolves.toBeUndefined();
    expect(scheduler.calls).toEqual([]);
    expect(reporter.errors).toHaveLength(1);
    expect(reporter.errors[0]).toBeInstanceOf(CronTriggerUnplannedError);
    expect((reporter.errors[0] as CronTriggerUnplannedError).details).toEqual({
      cron: "0 3 * * *",
    });
    expect(logger.lines).toEqual([
      { level: "warn", event: "scheduler.cron_unplanned", fields: { cron: "0 3 * * *" } },
    ]);
    expect(metrics.counters).toEqual([
      ["scheduler.cron.firings", 1, { cron: "0 3 * * *", outcome: "unplanned" }],
    ]);
  });

  it("never reads an expression from the plan's prototype", async () => {
    const { scheduler, reporter, container } = recording();
    await dispatchScheduled({ cron: "constructor", scheduledTime: TWO_AM }, container, PLAN);
    expect(scheduler.calls).toEqual([]);
    expect(reporter.errors[0]).toBeInstanceOf(CronTriggerUnplannedError);
  });

  it("reports a task with no handler and still runs the rest", async () => {
    const { scheduler, reporter, container } = recording();
    const ran: string[] = [];
    await dispatchScheduled({ cron: "* * * * *", scheduledTime: TWO_AM }, container, PLAN, {
      workflows: () => {
        ran.push("workflows");
        return Promise.resolve(0);
      },
    });
    expect(scheduler.calls).toHaveLength(1);
    expect(ran).toEqual(["workflows"]);
    expect(reporter.errors).toHaveLength(1);
    expect(reporter.errors[0]).toBeInstanceOf(CronTriggerTaskMissingError);
    expect((reporter.errors[0] as CronTriggerTaskMissingError).details).toEqual({
      cron: "* * * * *",
      task: "relay",
    });
  });

  it("runs every step when one throws, then throws that step's error", async () => {
    const { scheduler, logger, metrics, container } = recording();
    scheduler.failFire = "ops.cleanup.nightly@1";
    await expect(
      dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, PLAN),
    ).rejects.toThrow("ops.cleanup.nightly@1 failed");
    expect(scheduler.calls).toHaveLength(3);
    expect(logger.lines.filter((line) => line.level === "error").map((line) => line.event)).toEqual(
      ["scheduler.cron_step_failed"],
    );
    expect(metrics.counters).toContainEqual([
      "scheduler.cron.firings",
      1,
      { cron: "0 2 * * *", outcome: "failed" },
    ]);
  });

  it("throws an AggregateError when more than one step threw", async () => {
    const { scheduler, container } = recording();
    scheduler.failTick = true;
    scheduler.failFire = "reports.report.hourly@1";
    const failure = await dispatchScheduled(
      { cron: "0 2 * * *", scheduledTime: TWO_AM },
      container,
      PLAN,
    ).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AggregateError);
    expect((failure as AggregateError).errors).toHaveLength(2);
  });

  it("reports each failed step once, with its own error, and throws it marked as reported (STA-3953)", async () => {
    const { scheduler, reporter, container } = recording();
    scheduler.failTick = true;
    scheduler.failFire = "reports.report.hourly@1";
    const failure = await dispatchScheduled(
      { cron: "0 2 * * *", scheduledTime: TWO_AM },
      container,
      PLAN,
    ).catch((error: unknown) => error);
    expect(reporter.errors).toEqual((failure as AggregateError).errors);
    // the Workers runtime's `scheduled` sees the rethrow and adds no second report
    expect(isReported(failure)).toBe(true);
    expect(reportOnce(reporter, failure)).toBe(false);
    expect(reporter.errors).toHaveLength(2);
  });

  it("leaves a failed step unmarked when no reporter is bound, so the runtime reports it", async () => {
    const scheduler = new RecordingScheduler();
    scheduler.failFire = "ops.cleanup.nightly@1";
    const container = containerOf([[SchedulerService, scheduler]]);
    const failure = await dispatchScheduled(
      { cron: "0 2 * * *", scheduledTime: TWO_AM },
      container,
      PLAN,
    ).catch((error: unknown) => error);
    expect(isReported(failure)).toBe(false);
  });

  it("logs one line and records the firing's metrics, with no schedule input", async () => {
    const { logger, metrics, container } = recording();
    await dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, PLAN);
    expect(logger.lines).toEqual([
      {
        level: "info",
        event: "scheduler.cron_dispatched",
        fields: {
          cron: "0 2 * * *",
          at: "2026-12-06T02:00:00.000Z",
          pushed: 4,
          ticked: true,
          fired: 2,
          tasks: 0,
          failed: 0,
        },
      },
    ]);
    expect(metrics.counters).toEqual([
      ["scheduler.cron.firings", 1, { cron: "0 2 * * *", outcome: "ok" }],
      ["scheduler.cron.pushed", 4, { cron: "0 2 * * *" }],
    ]);
    expect(metrics.histograms).toEqual([["scheduler.cron.duration_ms", { cron: "0 2 * * *" }]]);
  });

  it("runs with no logger, metrics or reporter bound", async () => {
    const scheduler = new RecordingScheduler();
    const container = containerOf([[SchedulerService, scheduler]]);
    await dispatchScheduled({ cron: "0 3 * * *", scheduledTime: TWO_AM }, container, PLAN);
    await dispatchScheduled({ cron: "* * * * *", scheduledTime: TWO_AM }, container, PLAN);
    expect(scheduler.calls).toHaveLength(1);
  });

  it("resolves no scheduler for a row that only runs tasks", async () => {
    const container = containerOf([]);
    const ran: string[] = [];
    await dispatchScheduled(
      { cron: "* * * * *", scheduledTime: TWO_AM },
      container,
      { "* * * * *": { tick: false, fire: [], tasks: ["relay"] } },
      {
        relay: () => {
          ran.push("relay");
          return Promise.resolve(0);
        },
      },
    );
    expect(ran).toEqual(["relay"]);
  });

  it("refuses a firing with no finite scheduled time", async () => {
    const { container } = recording();
    await expect(
      dispatchScheduled({ cron: "0 2 * * *", scheduledTime: Number.NaN }, container, PLAN),
    ).rejects.toThrow(TypeError);
  });
});

/** A clock the test sets, read by the real scheduler for anything but the firing's slot. */
class SetClock extends Clock {
  at = TWO_AM;

  now(): Date {
    return new Date(this.at);
  }
}

/** Every job stored, reserving them; call it last. */
async function stored(jobs: MemoryQueueDriver): Promise<readonly QueuedJob[]> {
  const found: QueuedJob[] = [];
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- reserves one job after another until none is left
    const claim = await jobs.reserve(undefined, new Date(Date.UTC(2027, 0, 1)));
    // oxlint-disable-next-line no-await-in-loop -- see above
    const job = claim === undefined ? undefined : await jobs.load(claim.id);
    if (job === undefined) return found;
    found.push(job);
  }
}

/** The real scheduler over memory drivers, in a container with nothing else bound. */
function real() {
  const clock = new SetClock();
  const jobs = new MemoryQueueDriver();
  const scheduler = new SchedulerService(
    new QueueService(jobs, clock),
    new Locks(new MemoryLockDriver(clock), clock),
    new MemoryScheduleDriver(),
    new MemoryCronScopesDriver(),
    clock,
    buildConfig(SchedulerConfig),
    new RecordingLogger(),
    containerOf([]),
  );
  return { clock, jobs, container: containerOf([[SchedulerService, scheduler]]) };
}

describe("dispatchScheduled on the scheduler", () => {
  it("runs a late firing's scheduled slot, not the clock's", async () => {
    const { clock, jobs, container } = real();
    // the 02:00 firing runs at 02:07, past the hourly cron's slot and before the next one
    clock.at = Date.parse("2026-12-06T02:07:00.000Z");
    await dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, {
      "0 2 * * *": { tick: false, fire: ["ops.cleanup.nightly@1"] },
    });
    const [job] = await stored(jobs);
    expect(job?.key).toBe("ops.cleanup.nightly@1");
  });

  it("fires a late firing even when the clock has passed into the next slot", async () => {
    const { clock, jobs, container } = real();
    clock.at = Date.parse("2026-12-06T03:01:00.000Z");
    await dispatchScheduled({ cron: "0 * * * *", scheduledTime: TWO_AM }, container, {
      "0 * * * *": { tick: false, fire: ["reports.report.hourly@1"] },
    });
    // the 02:00 slot fired; the 03:00 firing later fires its own slot once
    await dispatchScheduled(
      { cron: "0 * * * *", scheduledTime: Date.parse("2026-12-06T03:00:00.000Z") },
      container,
      { "0 * * * *": { tick: false, fire: ["reports.report.hourly@1"] } },
    );
    expect(await stored(jobs)).toHaveLength(2);
  });

  it("pushes each run once when two firings of one minute overlap", async () => {
    const { jobs, container } = real();
    const plan: CronTriggerPlan = {
      "0 2 * * *": {
        tick: true,
        crons: true,
        fire: ["ops.cleanup.nightly@1", "reports.report.hourly@1"],
      },
    };
    await Promise.all([
      dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, plan),
      dispatchScheduled({ cron: "0 2 * * *", scheduledTime: TWO_AM }, container, plan),
    ]);
    expect((await stored(jobs)).map((job) => job.key).sort()).toEqual([
      "ops.cleanup.nightly@1",
      "reports.report.hourly@1",
    ]);
  });
});
