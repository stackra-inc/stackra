/**
 * Stackra file contract:
 * Purpose: overlap safety of `dispatchScheduled` on real Postgres: two Cron Trigger firings of one minute, each in an
 *          invocation of its own, push each cron run once per owner, whether the tick lock lets one through (the
 *          Postgres or Durable Object lock) or both (a lock store that failed open), because every run's fire record
 *          (`scheduler.fires`, keyed by fire key and slot) is written in the push's own transaction and a second
 *          writer of the same row waits for the first and records nothing. The same holds for two firings of a fire
 *          row (`fire(key, at)`), and for a fire row overlapping a tick of the same slot.
 * Boundary: integration tier (`.int`): runs only where `TESTBED_POSTGRES_HOST` names a Postgres and is skipped
 *           elsewhere. One fresh database for the file (`ownerPostgres`); each firing runs as the NOBYPASSRLS service
 *           role in a transaction of its own (`asService`, standing for the invocation's connection), with the owner
 *           isolation bound (`OwnerIsolation`), as a Workers service binds the tenancy driver. The jobs go to a memory
 *           queue whose push records the owner it ran in. Tests share the database and use a day each.
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decision 4: Cron Triggers, overlap safety); ADR 0148 (decisions 4 and 5); ADR 0239
 *                     (2026-11-07 amendment, gaps A and C); ADR 0182 (integration tier).
 */
import { Action } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import type { AnyClass, Container } from "@stackra/container";
import { ActorKind, Clock, Logger } from "@stackra/contracts";
import type { Duration, ScopeRef } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import type { LockLease } from "@stackra/locking/contracts";
import { MemoryQueueDriver, QueueService, registerJobs } from "@stackra/queue";
import type { QueuedJob } from "@stackra/queue/contracts";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { SchedulerConfig } from "#config/scheduler.config";
import { MemoryCronScopesDriver } from "#core/drivers/memory-cron-scopes.driver";
import { registerScheduledJobs } from "#core/functions/register-scheduled-jobs.function";
import { SchedulerService } from "#core/services/scheduler.service";
import {
  asService,
  HOST,
  OwnerIsolation,
  ownerPostgres,
} from "#node/__tests__/fixtures/owner-postgres.fixture";
import type { OwnerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import { PostgresScheduleDriver } from "#node/drivers/postgres-schedule.driver";
import { dispatchScheduled } from "#worker/functions/dispatch-scheduled.function";
import type { CronTriggerPlan } from "#worker/types/cron-trigger-plan.type";

/** Two owners (tenant nodes) and their scopes. */
const ACME = "scp_01jab3k4m5n6p7q8r9s0t1v2w3";
const GLOBEX = "scp_01jab3k4m5n6p7q8r9s0t1v2w4";
const ACME_SCOPE: ScopeRef = { id: ACME, path: "platform.alpha.acme" };
const GLOBEX_SCOPE: ScopeRef = { id: GLOBEX, path: "platform.alpha.globex" };

/** Noon UTC on day `day` of December 2026: the slot both crons run in. */
const noon = (day: number): number => Date.UTC(2026, 11, day, 12, 0, 0);

class SilentLogger extends Logger {
  debug(): void {}

  info(): void {}

  warn(): void {}

  error(): void {}
}

/** A clock the test sets; the dispatch reads the firing's scheduled time, never this. */
class FixedClock extends Clock {
  at = new Date(noon(1));

  now(): Date {
    return new Date(this.at);
  }
}

/** A lock store that failed open: every caller gets the lock, as two isolates with no shared lock would. */
class OpenLockDriver extends MemoryLockDriver {
  private issued = 0;

  override tryAcquire(keys: readonly string[], owner: string, _ttl: Duration) {
    this.issued += 1;
    return Promise.resolve<LockLease | undefined>({ keys: [...keys], owner, token: this.issued });
  }

  override renew(): Promise<boolean> {
    return Promise.resolve(true);
  }

  override release(): Promise<void> {
    return Promise.resolve();
  }
}

class RecountAction extends Action({
  key: "recount",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "0 12 * * *", perScope: true } },
}) {
  async handle(_input: object): Promise<void> {}
}

class ReportAction extends Action({
  key: "report",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "0 12 * * *" } },
}) {
  async handle(_input: object): Promise<void> {}
}

const ROWS = [
  { type: RecountAction, key: "stock.recount@1" },
  { type: ReportAction, key: "reports.report@1" },
];
registerJobs(ROWS);
registerScheduledJobs(ROWS);

/** Where one push ran, and the job. */
interface Pushed {
  readonly owner: string;
  readonly job: QueuedJob;
}

/** A memory queue whose push records the owner setting of the database transaction it ran in. */
class RecordingQueueDriver extends MemoryQueueDriver {
  readonly pushed: Pushed[] = [];

  /** The database each push reads its owner setting from. */
  private readonly database: Database;

  constructor(database: Database) {
    super();
    this.database = database;
  }

  override async push(job: QueuedJob): Promise<boolean> {
    const [row] = (await this.database
      .em()
      .execute("select coalesce(current_setting('app.tenant_id', true), '') as owner")) as {
      owner: string;
    }[];
    this.pushed.push({ owner: row?.owner ?? "?", job });
    return super.push(job);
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

/** Every run pushed on `day`, as `key owner scope`, sorted. */
const runsOn = (jobs: RecordingQueueDriver) =>
  jobs.pushed
    .map((push) => `${push.job.key} ${push.owner || "-"} ${push.job.scope?.id ?? "-"}`)
    .sort();

/** One run of each cron per owner: the per-scope recount in both, the platform report once. */
const ONCE = [
  `reports.report@1 - -`,
  `stock.recount@1 ${ACME} ${ACME}`,
  `stock.recount@1 ${GLOBEX} ${GLOBEX}`,
].sort();

describe.skipIf(HOST === undefined)("dispatchScheduled overlap safety on Postgres", () => {
  let postgres: OwnerPostgres;
  let driver: PostgresScheduleDriver;

  beforeAll(async () => {
    postgres = await ownerPostgres();
    driver = new PostgresScheduleDriver(postgres.database);
  }, 120_000);

  afterAll(async () => {
    await postgres?.close();
  });

  /** A scheduler over the Postgres store and a recording queue, with `lock` as its lock store, in a container. */
  const serviceOf = (lock: (clock: Clock) => MemoryLockDriver) => {
    const clock = new FixedClock();
    const jobs = new RecordingQueueDriver(postgres.database);
    const cronScopes = new MemoryCronScopesDriver();
    cronScopes.scopes = [ACME_SCOPE, GLOBEX_SCOPE];
    const scheduler = new SchedulerService(
      new QueueService(jobs, clock),
      new Locks(lock(clock), clock),
      driver,
      cronScopes,
      clock,
      buildConfig(SchedulerConfig),
      new SilentLogger(),
      containerOf([[CallIsolation, new OwnerIsolation(postgres)]]),
    );
    return { jobs, clock, container: containerOf([[SchedulerService, scheduler]]) };
  };

  /** Two firings of `cron` at `scheduledTime`, each in an invocation (a no-owner transaction) of its own, at once. */
  const overlap = (
    container: Container,
    plan: CronTriggerPlan,
    cron: string,
    scheduledTime: number,
  ) =>
    Promise.all(
      [0, 1].map(() =>
        asService(postgres, undefined, () =>
          dispatchScheduled({ cron, scheduledTime }, container, plan),
        ),
      ),
    );

  it("pushes each run once when two minute ticks overlap and the lock lets one through", async () => {
    const { jobs, clock, container } = serviceOf((at) => new MemoryLockDriver(at));
    clock.at = new Date(noon(2) + 5000);
    await overlap(container, { "* * * * *": { tick: true, fire: [] } }, "* * * * *", noon(2));
    expect(runsOn(jobs)).toEqual(ONCE);
  });

  it("pushes each run once when two minute ticks overlap and the lock lets both through", async () => {
    const { jobs, clock, container } = serviceOf((at) => new OpenLockDriver(at));
    clock.at = new Date(noon(3) + 5000);
    await overlap(container, { "* * * * *": { tick: true, fire: [] } }, "* * * * *", noon(3));
    expect(runsOn(jobs)).toEqual(ONCE);
  });

  it("fires each key's slot once per owner when two firings of a fire row overlap", async () => {
    const { jobs, clock, container } = serviceOf((at) => new MemoryLockDriver(at));
    // late: the clock is past the slot, the firings carry the scheduled noon
    clock.at = new Date(noon(4) + 4 * 60_000);
    const plan: CronTriggerPlan = {
      "0 12 * * *": { tick: false, fire: ["stock.recount@1", "reports.report@1"] },
    };
    await overlap(container, plan, "0 12 * * *", noon(4));
    expect(runsOn(jobs)).toEqual(ONCE);
  });

  it("pushes each run once when a fire row and a tick of the same slot overlap", async () => {
    const { jobs, clock, container } = serviceOf((at) => new OpenLockDriver(at));
    clock.at = new Date(noon(5) + 5000);
    const plan: CronTriggerPlan = {
      "* * * * *": { tick: true, fire: [] },
      "0 12 * * *": { tick: false, fire: ["stock.recount@1", "reports.report@1"] },
    };
    await Promise.all([
      asService(postgres, undefined, () =>
        dispatchScheduled({ cron: "* * * * *", scheduledTime: noon(5) }, container, plan),
      ),
      asService(postgres, undefined, () =>
        dispatchScheduled({ cron: "0 12 * * *", scheduledTime: noon(5) }, container, plan),
      ),
    ]);
    expect(runsOn(jobs)).toEqual(ONCE);
  });
});
