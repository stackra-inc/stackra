/**
 * Stackra file contract:
 * Purpose: the in-process scheduler's real path on Postgres (STA-3273, re-review R-H1 and R-M1): two members in one
 *          process, each with its own database (its own `scheduler` store and its own `locking.lock_tokens`), each
 *          with a cron action of its own and two replicas. Every replica is a `SchedulerService` over its own
 *          connection, the Postgres schedule driver and the Postgres lock driver, driven by `startInProcessScheduler`
 *          ticking its member's own cron keys (`tick(undefined, { crons: [keys] })`, as gen's `cron.ts` writes it).
 *          Through three minutes in lockstep, each cron is pushed once a minute, never once per replica or per
 *          member, and a queue worker (`QueueWorkerService`) runs each pushed job once. A member that ticked every
 *          registered cron (`crons: true`, the bug the re-review found) would push the other member's cron too, and
 *          the test shows that it does, so the scoping is what keeps each run single.
 * Boundary: integration tier (`.int`): runs only where `TESTBED_POSTGRES_HOST` names a Postgres and is skipped elsewhere.
 *           Two fresh databases (`ownerPostgres`), each with the locking package's `lock_tokens` table and the queue
 *           package's `queue.jobs` store made from their exported migrations. The scheduler runs as the superuser
 *           (row security is the isolation test's subject, not this one's). Each member's ticks push into its own
 *           Postgres queue (`PostgresQueueDriver`), and its worker runs what is there.
 * Runtime: node (vitest)
 * Governing contract: ADR 0148 (decisions 4 and 5); ADR 0149 (Postgres locks); ADR 0182 (integration tier); the
 *                     2026-12-04 loop 1 plan, step 10, item A3.
 */
import { Action, MemoryRateLimitStoreDriver } from "@stackra/actions";
import type { Resolver } from "@stackra/actions";
import { AccessControl, RateLimitStore } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { type AnyClass, type Container, Driver } from "@stackra/container";
import { ActorKind, Clock, Logger } from "@stackra/contracts";
import { compileMigration, Database } from "@stackra/database";
import { PostgresDatabaseDriver } from "@stackra/database/node";
import { Locks } from "@stackra/locking";
import { CreateLockTokensMigration, PostgresLockDriver } from "@stackra/locking/node";
import { QueueService, registerJobs } from "@stackra/queue";
import {
  AddJobFairnessMigration,
  AddNamespacedReservationMigration,
  ContractQueueTenancyMigration,
  CreateJobsMigration,
  PostgresQueueDriver,
  QueueWorkerService,
} from "@stackra/queue/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { SchedulerConfig } from "#config/scheduler.config";
import { MemoryCronScopesDriver } from "#core/drivers/memory-cron-scopes.driver";
import { registerScheduledJobs } from "#core/functions/register-scheduled-jobs.function";
import { startInProcessScheduler } from "#core/functions/start-in-process-scheduler.function";
import { SchedulerService } from "#core/services/scheduler.service";
import { HOST, ownerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import type { OwnerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import { PostgresScheduleDriver } from "#node/drivers/postgres-schedule.driver";

/** How many times each member's action ran, by member. */
const ran: Record<string, number> = { catalogue: 0, billing: 0 };

/** The catalogue member's cron: every minute. */
class CatalogueTickAction extends Action({
  key: "catalogue.publish_tick",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "* * * * *" } },
}) {
  async handle(_input: object): Promise<void> {
    ran["catalogue"] = (ran["catalogue"] ?? 0) + 1;
  }
}

/** The billing member's cron: every minute too. */
class BillingTickAction extends Action({
  key: "billing.send_reminders",
  actors: [ActorKind.System],
  job: { queue: "default", cron: { schedule: "* * * * *" } },
}) {
  async handle(_input: object): Promise<void> {
    ran["billing"] = (ran["billing"] ?? 0) + 1;
  }
}

/** The two members' locked keys, both in the one process-wide registry, as one image hosts them. */
const CATALOGUE_KEY = "catalogue.catalogue.publish_tick@1";
const BILLING_KEY = "billing.billing.send_reminders@1";
const ROWS = [
  { type: CatalogueTickAction, key: CATALOGUE_KEY },
  { type: BillingTickAction, key: BILLING_KEY },
];
registerJobs(ROWS);
registerScheduledJobs(ROWS);

/** 9 November 2026, 12:00:30 UTC. */
const START = Date.UTC(2026, 10, 9, 12, 0, 30);

/** A clock every replica shares, as containers on one host share the kernel's. */
class SharedClock extends Clock {
  at = START;

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that drops everything. */
class SilentLogger extends Logger {
  debug(): void {}

  info(): void {}

  warn(): void {}

  error(): void {}
}

/** Lets every action through. */
class AllowAll extends Driver(AccessControl) {
  async require(): Promise<void> {}

  async authorize(): Promise<void> {}
}

/** A resolver binding `bound`. */
function resolverOf(bound: readonly (readonly [AnyClass, object])[]): Resolver {
  const map = new Map<AnyClass, object>(bound);
  return {
    has: (type) => map.has(type),
    get: <T extends object>(type: AnyClass<T>) => map.get(type) as T,
  };
}

/** An empty container: no isolation bound, so platform crons push as the platform. */
const EMPTY = { has: () => false, get: () => undefined } as unknown as Container;

/** A gate: a promise and the function that opens it. */
function gate(): { readonly opened: Promise<void>; readonly open: () => void } {
  const resolvers: (() => void)[] = [];
  const opened = new Promise<void>((resolve) => {
    resolvers.push(resolve);
  });
  return { opened, open: () => resolvers[0]?.() };
}

/** Lets pending work run. */
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 20);
  });

/** One member: its database, its queue, its cron keys and its replicas' connections. */
interface Member {
  readonly name: string;
  readonly postgres: OwnerPostgres;
  readonly jobs: PostgresQueueDriver;
  readonly keys: readonly string[];
  readonly connections: PostgresDatabaseDriver[];
}

describe.skipIf(HOST === undefined)("the in-process scheduler on Postgres", () => {
  const members: Member[] = [];

  beforeAll(async () => {
    for (const [name, keys] of [
      ["catalogue", [CATALOGUE_KEY]],
      ["billing", [BILLING_KEY]],
    ] as const) {
      const postgres = await ownerPostgres();
      // The lock table and the queue store, from the packages' own migrations, as gen compiles them.
      await postgres.apply(
        compileMigration(CreateLockTokensMigration, { schema: "locking", createsSchema: true }),
      );
      for (const [index, migration] of [
        CreateJobsMigration,
        AddJobFairnessMigration,
        ContractQueueTenancyMigration,
        AddNamespacedReservationMigration,
      ].entries())
        await postgres.apply(
          compileMigration(migration, { schema: "queue", createsSchema: index === 0 }),
        );
      const [row] = (await postgres.database.em().execute("select current_database() as name")) as {
        name: string;
      }[];
      // Each replica holds its own connection pool, as each container does.
      const connections = await Promise.all(
        [1, 2].map(() =>
          PostgresDatabaseDriver.connect({
            url: `postgres://postgres@${HOST ?? "localhost"}:5432/${row?.name ?? ""}`,
            entities: [],
          }),
        ),
      );
      members.push({
        name,
        postgres,
        jobs: new PostgresQueueDriver(postgres.database),
        keys,
        connections,
      });
    }
  }, 120_000);

  afterAll(async () => {
    for (const member of members) {
      for (const connection of member.connections) await connection.close();
      await member.postgres.close();
    }
  });

  /**
   * Runs every member's two replicas through three minute boundaries in lockstep, each loop ticking `crons` (its own
   * keys, or every registered cron); returns each member's pushed jobs by key.
   */
  async function run(
    crons: (member: Member) => boolean | readonly string[],
  ): Promise<Record<string, Record<string, number>>> {
    const clock = new SharedClock();
    const gates = [1, 2, 3].map(() => gate());
    const loops: { readonly done: Promise<void>; ticked: number }[] = [];
    for (const member of members)
      for (const connection of member.connections) {
        // The replica's one connection serves its lock, its schedule store and its queue, as one container's does.
        const service = new SchedulerService(
          new QueueService(new PostgresQueueDriver(connection), clock),
          new Locks(new PostgresLockDriver(connection), clock),
          new PostgresScheduleDriver(connection),
          new MemoryCronScopesDriver(),
          clock,
          buildConfig(SchedulerConfig, { values: {} }),
          new SilentLogger(),
          EMPTY,
        );
        let waits = 0;
        const entry = { done: Promise.resolve(), ticked: 0 };
        const loop = startInProcessScheduler({
          env: { STACKRA_SCHEDULER: "in-process" },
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
            await service.tick(undefined, { crons: crons(member) });
            entry.ticked += 1;
          },
          onError: (error) => {
            throw error;
          },
        });
        loops.push(Object.assign(entry, { done: loop.done }));
      }
    for (const [minute, next] of gates.entries()) {
      clock.at = START - 30_000 + (minute + 1) * 60_000;
      next.open();
      // oxlint-disable-next-line no-await-in-loop -- each minute waits for every replica's tick of the minute before
      while (loops.some((loop) => loop.ticked < minute + 1)) await settle();
    }
    await Promise.all(loops.map((loop) => loop.done));
    const counts: Record<string, Record<string, number>> = {};
    for (const member of members) {
      // raw-sql: a check of what the ticks stored in the member's queue, as the superuser
      const rows = (await member.postgres.database
        .em()
        .execute("select job_key, count(*)::int as n from queue.jobs group by job_key")) as {
        job_key: string;
        n: number;
      }[];
      counts[member.name] = Object.fromEntries(rows.map((row) => [row.job_key, row.n]));
    }
    return counts;
  }

  it("pushes each member's cron once a minute across two members and four replicas, and the worker runs each once", async () => {
    expect(await run((member) => member.keys)).toEqual({
      catalogue: { [CATALOGUE_KEY]: 3 },
      billing: { [BILLING_KEY]: 3 },
    });
    // Each member's worker runs what its ticks stored in Postgres, each job once; a completed job leaves the table.
    ran["catalogue"] = 0;
    ran["billing"] = 0;
    const clock = new SharedClock();
    clock.at = START + 4 * 60_000;
    for (const member of members) {
      const worker = new QueueWorkerService(member.jobs, clock);
      worker.connect(
        resolverOf([
          [AccessControl, new AllowAll()],
          [CatalogueTickAction, new CatalogueTickAction()],
          [BillingTickAction, new BillingTickAction()],
          [RateLimitStore, new MemoryRateLimitStoreDriver()],
          [Database, member.postgres.database],
        ]),
      );
      await worker.drain();
    }
    expect(ran).toEqual({ catalogue: 3, billing: 3 });
    for (const member of members) {
      // raw-sql: the check that every job left the queue once it ran
      const [left] = (await member.postgres.database
        .em()
        .execute("select count(*)::int as n from queue.jobs")) as { n: number }[];
      expect(left?.n).toBe(0);
    }
  });

  it("would push every cron once per member if each member ticked the whole registry (the re-review's R-H1)", async () => {
    const counts = await run(() => true);
    // Each member's own store records the other member's cron as new too, so both push it.
    expect(counts["catalogue"]?.[BILLING_KEY]).toBeGreaterThan(0);
    expect(counts["billing"]?.[CATALOGUE_KEY]).toBeGreaterThan(0);
  });
});
