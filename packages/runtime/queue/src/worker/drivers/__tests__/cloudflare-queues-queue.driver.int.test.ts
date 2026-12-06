/**
 * Stackra file contract:
 * Purpose: integration tests of `CloudflareQueuesQueueDriver` on Postgres, as the NOBYPASSRLS service role: a tenant's
 *          pushed job is a row of that tenant (`tenant_id` from the call, never from input); its delivery claims it only
 *          in that tenant's isolation (another tenant and no tenant read nothing: a delivery there is not due within the
 *          commit grace and settled after it, fail closed), once (a duplicate waits for the lease), and its retry,
 *          dead letter and redrive change the row there; the sweep reserves an overdue job across owners through
 *          `queue.reserve_job` and republishes it in its owner; the real claim SQL (`lease::interval`, the reservation
 *          predicate) runs; and the shared `QueueDriver` conformance suite passes through Queues delivery on real rows.
 * Boundary: integration tier (`.int`): runs only where `TESTBED_POSTGRES_HOST` names a Postgres and is skipped
 *           elsewhere. One fresh database for the file (`ownerPostgres`); the superuser seeds and checks, everything
 *           under test runs as the service role. A delivered job's isolation takes the tenant of its scope for a system
 *           actor, as the tenancy driver does (the queue cannot import @stackra/tenancy).
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decision 4); ADR 0239 (2026-11-07 amendment, gaps A and C); ADR 0148 (decisions 1 and
 *                     3); ADR 0495; ADR 0182 (integration tier); `.agents/rules/tenancy.md` (points 7 and 8).
 */
import type { Resolver } from "@stackra/actions";
import { CallIsolation } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import {
  type Actor,
  ActorKind,
  Clock,
  Duration,
  type PublicId,
  type ScopeRef,
} from "@stackra/contracts";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { QueueConfig } from "#config/queue.config";
import { JobStatus } from "#contracts/index";
import type { QueuedJob } from "#contracts/index";
import { JobNotDueError } from "#core/errors/job-not-due.error";
import { JobSettledError } from "#core/errors/job-settled.error";
import { inDeliveredJobOwner } from "#core/functions/in-delivered-job-owner.function";
import { inJobOwner } from "#core/functions/in-job-owner.function";
import { asService, HOST, ownerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import type { OwnerPostgres } from "#node/__tests__/fixtures/owner-postgres.fixture";
import { runQueueConformance } from "#testing/functions/run-queue-conformance.function";
import { deliveringView } from "#worker/__tests__/fixtures/delivering-view.fixture";
import { RecordingBroker } from "#worker/__tests__/fixtures/recording-broker.fixture";
import { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";

/** Two owners (tenant nodes). */
const ACME = "scp_01jab3k4m5n6p7q8r9s0t1v2w3";
const GLOBEX = "scp_01jab3k4m5n6p7q8r9s0t1v2w4";

/** A clock a test moves. */
class ManualClock extends Clock {
  time = Date.UTC(2026, 11, 6, 12);

  now(): Date {
    return new Date(this.time);
  }
}

/**
 * The tenancy driver's isolation on the fixture's database: as the service role, `app.tenant_id` from the actor's
 * `scopeId`, or, for a system actor with none, from its scope (a tenant node), as `CallIsolationDriver` resolves it.
 */
class ScopedOwnerIsolation extends Driver(CallIsolation) {
  /** The file's database and role. */
  private readonly postgres: OwnerPostgres;

  /**
   * @param postgres - the file's database and role.
   */
  constructor(postgres: OwnerPostgres) {
    super();
    this.postgres = postgres;
  }

  /** Implements `CallIsolation.run`, documented there. */
  run<T>(
    actor: Actor,
    scope: ScopeRef | readonly ScopeRef[] | undefined,
    work: (actor?: Actor) => Promise<T>,
  ): Promise<T> {
    const first = Array.isArray(scope) ? scope[0] : (scope as ScopeRef | undefined);
    const owner =
      actor.scopeId ??
      (actor.kind === ActorKind.System && first !== undefined ? first.id : undefined);
    return asService(this.postgres, owner, () => work(actor));
  }
}

/** A scope at a tenant node. */
const scopeOf = (owner: string): ScopeRef => ({
  id: owner as PublicId<"scp">,
  path: `platform.app.${owner}`,
});

/** The refusal `work` rejects with. */
async function refusal(work: () => Promise<unknown>): Promise<unknown> {
  try {
    await work();
  } catch (error) {
    return error;
  }
  throw new Error("expected a rejection");
}

describe.skipIf(HOST === undefined)("cloudflare_queues rows on Postgres", () => {
  let postgres: OwnerPostgres;
  let isolation: ScopedOwnerIsolation;
  const clock = new ManualClock();
  const broker = new RecordingBroker();
  let driver: CloudflareQueuesQueueDriver;

  /** A resolver binding the isolation only, for the delivered-job helper. */
  const resolver = (): Resolver => ({
    has: (type) => type === CallIsolation,
    get: <T extends object>() => isolation as unknown as T,
  });

  /** A waiting job of `owner` (none: a platform job), due now. */
  const jobOf = (id: string, owner?: string, fields: Partial<QueuedJob> = {}): QueuedJob => ({
    id: id as PublicId<"job">,
    queue: "it",
    key: "it.job.run@1",
    input: { n: 1 },
    ...(owner === undefined ? {} : { scope: scopeOf(owner) }),
    status: JobStatus.Waiting,
    attempts: 0,
    runAt: clock.now(),
    lease: Duration.minutes(6),
    ...fields,
  });

  /** The superuser's view of row `id`. */
  const rowOf = async (id: string) => {
    const [row] = (await postgres.database
      .em()
      .execute('select tenant_id as owner, status, attempts from "queue"."jobs" where id = ?', [
        id,
      ])) as {
      owner: string | null;
      status: string;
      attempts: number;
    }[];
    return row;
  };

  beforeAll(async () => {
    postgres = await ownerPostgres();
    isolation = new ScopedOwnerIsolation(postgres);
    driver = new CloudflareQueuesQueueDriver(
      broker,
      postgres.database,
      clock,
      // A runway value is text ("30s"), read into a Duration by the schema, so it is not typed as the field is.
      buildConfig(QueueConfig, { values: { cloudflareQueues: { commitGrace: "30s" } } as never }),
    );
  }, 120_000);

  afterAll(async () => {
    await postgres?.close();
  });

  it("keeps a tenant's job in that tenant, claimed only there and once", async () => {
    expect(await asService(postgres, ACME, () => driver.push(jobOf("job_acme_1", ACME)))).toBe(
      true,
    );
    expect(await rowOf("job_acme_1")).toEqual({ owner: ACME, status: "waiting", attempts: 0 });
    const delivered = broker.deliveredAt(-1);
    const elsewhere = await refusal(() =>
      asService(postgres, GLOBEX, () => driver.claim(delivered, clock.now())),
    );
    expect(elsewhere).toBeInstanceOf(JobNotDueError);
    const nowhere = await refusal(() =>
      asService(postgres, undefined, () => driver.claim(delivered, clock.now())),
    );
    expect(nowhere).toBeInstanceOf(JobNotDueError);
    const claimed = await inDeliveredJobOwner(resolver(), delivered, () =>
      driver.claim(delivered, clock.now()),
    );
    expect([claimed.status, claimed.attempts]).toEqual([JobStatus.Running, 1]);
    const duplicate = await refusal(() =>
      inDeliveredJobOwner(resolver(), delivered, () => driver.claim(delivered, clock.now())),
    );
    expect((duplicate as JobNotDueError).runAt).toBe(
      new Date(clock.time + 6 * 60_000).toISOString(),
    );
  });

  it("settles a delivery another tenant cannot read once the commit grace passed", async () => {
    await asService(postgres, ACME, () => driver.push(jobOf("job_acme_2", ACME)));
    const delivered = broker.deliveredAt(-1);
    const later = new Date(clock.time + 31_000);
    expect(
      await refusal(() => asService(postgres, GLOBEX, () => driver.claim(delivered, later))),
    ).toBeInstanceOf(JobSettledError);
    expect((await rowOf("job_acme_2"))?.status).toBe("waiting");
  });

  it("retries, dead-letters and redrives a job in its tenant", async () => {
    await asService(postgres, ACME, () => driver.push(jobOf("job_acme_3", ACME)));
    const delivered = broker.deliveredAt(-1);
    const inOwner = <T>(work: () => Promise<T>) => inDeliveredJobOwner(resolver(), delivered, work);
    await inOwner(() => driver.claim(delivered, clock.now()));
    await inOwner(() =>
      driver.retry("job_acme_3", new Date(clock.time + 10_000), { code: "x", message: "x" }),
    );
    expect(await rowOf("job_acme_3")).toEqual({ owner: ACME, status: "waiting", attempts: 1 });
    const retried = broker.deliveredAt(-1);
    const at = new Date(clock.time + 10_000);
    await inOwner(() => driver.claim(retried, at));
    await inOwner(() => driver.deadLetter("job_acme_3", { code: "gone", message: "gone" }));
    expect((await rowOf("job_acme_3"))?.status).toBe("dead");
    expect(await asService(postgres, GLOBEX, () => driver.redrive("job_acme_3", at))).toBe(false);
    expect(await asService(postgres, ACME, () => driver.redrive("job_acme_3", at))).toBe(true);
    expect(await rowOf("job_acme_3")).toEqual({ owner: ACME, status: "waiting", attempts: 0 });
  });

  it("sweeps an overdue job across owners and republishes it in its owner", async () => {
    const lost = jobOf("job_acme_lost", ACME, { runAt: new Date(clock.time - 10 * 60_000) });
    await asService(postgres, ACME, () => driver.push(lost));
    const sent = broker.sent.length;
    const claim = await asService(postgres, undefined, () => driver.reserveOverdue(clock.now()));
    expect(claim).toEqual({ id: "job_acme_lost", ownerId: ACME });
    await inJobOwner(isolation, claim?.ownerId, "job_acme_lost", () =>
      driver.republish("job_acme_lost", clock.now()),
    );
    expect(await rowOf("job_acme_lost")).toEqual({
      owner: ACME,
      status: "waiting",
      attempts: 0,
    });
    expect(broker.sent.slice(sent).map((entry) => entry.message.id)).toEqual([
      `job_acme_lost:swept:${clock.time}`,
    ]);
  });

  it("passes the QueueDriver conformance suite through Queues delivery on real rows", async () => {
    const results = await runQueueConformance(
      async () => {
        // raw-sql: each case starts on empty tables, as the superuser
        await postgres.database.em().execute('truncate "queue"."jobs", "queue"."job_batches"');
        const own = new RecordingBroker();
        return deliveringView(
          new CloudflareQueuesQueueDriver(own, postgres.database, clock, buildConfig(QueueConfig)),
          own,
        );
      },
      { skip: ["queue.priority", "queue.fair-scopes", "queue.scope-cap"] },
    );
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});
