/**
 * Stackra file contract:
 * Purpose: `PostgresQueueDriver`, the server's `QueueDriver`: jobs are rows of `queue.jobs`; a reservation is the system
 *          function `queue.reserve_job`, one `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`, so
 *          concurrent workers never take the same job and never wait on each other; a unique job's conflict is the
 *          partial unique index on `unique_key`, global across owners. The pick is fair: priority, then the scope with
 *          the fewest running jobs on the queue (a lateral count), then `run_at`, skipping a scope at its
 *          `scope_concurrency`. Batches are rows of `queue.job_batches`.
 * Boundary: raw SQL on the running context's entity manager, one statement per method, every value a bound parameter
 *           and every result row read through zod. A push inside an action's transaction joins it, so the job commits
 *           with the action's writes or not at all. The table is tenant-owned in the platform form (`queue.0003`):
 *           `reserve` and `claimDead` go through the system functions `queue.reserve_job` (which writes the lease
 *           columns only) and `queue.claim_dead_jobs`, which return ids and owners only; every other statement runs
 *           under the caller's row-level security, so a job is read or changed only in its owner's isolation (a
 *           platform job in the platform's). A redrive's check for a live job holding the same unique key reads every
 *           owner through `queue.unique_key_holders`. `tenant_id` is never written here: its default takes the call's
 *           `app.tenant_id`. Input, origin and last error are `jsonb`. With a namespace (`QueueConfig.namespace`, the
 *           member key a Compose target sets), every queue name and unique key it stores, reserves or lists is
 *           `<namespace>:<name>`, and read back without it, so members whose processes share one database keep their
 *           jobs apart. A reserve, a dead-letter claim or list with no queue named keeps to the driver's namespace
 *           (`queue.reserve_job_in`, `queue.claim_dead_jobs_in`): a namespaced driver takes any queue of its own, and a
 *           driver with no namespace takes only bare names, never a member's `<namespace>:` jobs (STA-3273, round 6). A
 *           queue name holding a `:` is refused (round 7): it would read as another member's queue.
 * Runtime: node
 * Governing contract: ADR 0148 (decisions 1, 2 and 3: fair queues, Postgres with SKIP LOCKED); ADR 0239 (2026-11-07
 *                     amendment, gaps A and C); ADR 0160 (raw SQL is parameterised and typed with zod); ADR 0142
 *                     (drivers behind ports); ADR 0294 (decision 16).
 */
import { Driver } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import type { Actor, Duration, PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { z } from "zod";

import type { QueueConfig } from "#config/queue.config";
import { JobStatus, QueueDriver } from "#contracts/index";
import type {
  ChainedJob,
  JobBatch,
  JobClaim,
  JobError,
  JobThrottle,
  QueuedJob,
} from "#contracts/index";

/** The job table, in the package's schema. */
const TABLE = '"queue"."jobs"';

/** The batch table, in the package's schema. */
const BATCHES = '"queue"."job_batches"';

/** The columns a job is read from. */
const COLUMNS =
  "id, queue, job_key, input, origin, scope_id, scope_path, idempotency_key, unique_key, caused_by, status, attempts, run_at, lease, last_error, " +
  "priority, scope_concurrency, throttle, batch_id, chain";

/** One row of `queue.jobs`. */
const ROW = z.object({
  id: z.string().startsWith("job_"),
  queue: z.string(),
  job_key: z.string(),
  input: z.unknown(),
  origin: z.record(z.string(), z.unknown()).nullable(),
  scope_id: z.string().nullable(),
  scope_path: z.string().nullable(),
  idempotency_key: z.string().nullable(),
  unique_key: z.string().nullable(),
  caused_by: z.string().nullable(),
  status: z.enum(Enum.values(JobStatus) as [JobStatus, ...JobStatus[]]),
  attempts: z.number().int(),
  run_at: z.coerce.date(),
  lease: z.string(),
  last_error: z.object({ code: z.string(), message: z.string() }).nullable(),
  priority: z.number().int(),
  scope_concurrency: z.number().int().nullable(),
  throttle: z.object({ perMinute: z.number().int(), key: z.string() }).nullable(),
  batch_id: z.string().nullable(),
  chain: z.array(z.object({ key: z.string(), input: z.unknown() })).nullable(),
});

/** One row of `queue.job_batches`. */
const BATCH = z.object({
  id: z.string(),
  total: z.number().int(),
  done: z.number().int(),
  failed: z.number().int(),
});

/** Rows of `queue.job_batches`. */
const BATCH_ROWS = z.array(BATCH);

/** Rows of `queue.jobs`. */
const ROWS = z.array(ROW);

/** Rows that carry only the job id. */
const IDS = z.array(z.object({ id: z.string() }));

/** Rows of a claim function. */
const CLAIMS = z.array(
  z.object({ id: z.string().startsWith("job_"), tenant_id: z.string().nullable() }),
);

/** The claims of `rows`, a claim function's result. */
function claimsOf(rows: unknown): readonly JobClaim[] {
  return CLAIMS.parse(rows).map((row) =>
    Object.freeze({
      id: row.id as PublicId<"job">,
      ...(row.tenant_id === null ? {} : { ownerId: row.tenant_id as PublicId<"scp"> }),
    }),
  );
}

/** The job of one row, its queue name and unique key read back without `prefix`. */
function jobOf(row: z.infer<typeof ROW>, prefix = ""): QueuedJob {
  const bare = (value: string): string =>
    prefix !== "" && value.startsWith(prefix) ? value.slice(prefix.length) : value;
  return Object.freeze({
    id: row.id as PublicId<"job">,
    queue: bare(row.queue),
    key: row.job_key,
    input: row.input,
    ...(row.origin === null ? {} : { origin: row.origin as unknown as Actor }),
    ...(row.scope_id === null || row.scope_path === null
      ? {}
      : { scope: { id: row.scope_id as PublicId<"scp">, path: row.scope_path } }),
    ...(row.idempotency_key === null ? {} : { idempotencyKey: row.idempotency_key }),
    ...(row.unique_key === null ? {} : { uniqueKey: bare(row.unique_key) }),
    ...(row.caused_by === null ? {} : { causedBy: row.caused_by }),
    status: row.status,
    attempts: row.attempts,
    runAt: row.run_at,
    lease: row.lease as Duration,
    ...(row.last_error === null ? {} : { lastError: row.last_error }),
    ...(row.priority === 0 ? {} : { priority: row.priority }),
    ...(row.scope_concurrency === null ? {} : { scopeConcurrency: row.scope_concurrency }),
    ...(row.throttle === null ? {} : { throttle: row.throttle as JobThrottle }),
    ...(row.batch_id === null ? {} : { batchId: row.batch_id }),
    ...(row.chain === null ? {} : { chain: row.chain as readonly ChainedJob[] }),
  });
}

/** The first batch of `rows`, if any. */
function batchOf(rows: unknown): JobBatch | undefined {
  const [row] = BATCH_ROWS.parse(rows);
  return row === undefined ? undefined : Object.freeze({ ...row });
}

/**
 * Keeps jobs in Postgres.
 *
 * @example
 * // generated wiring: { port: QueueDriver, selectedBy: "config:queue.driver", candidates: { postgres: … } }
 */
export class PostgresQueueDriver extends Driver(QueueDriver) {
  /** The connected database. */
  private readonly database: Database;

  /** `<namespace>:` when the configuration names a namespace, else empty. */
  private readonly prefix: string;

  /**
   * @param database - the connected database whose running transaction each statement joins.
   * @param config - the queue configuration; its `namespace` keeps this member's jobs apart in a shared database.
   */
  constructor(database: Database, config?: QueueConfig) {
    super();
    this.database = database;
    this.prefix = config?.namespace ? `${config.namespace}:` : "";
  }

  /** Stores `job` as waiting; `false` when a live job holds its `uniqueKey`. */
  async push(job: QueuedJob): Promise<boolean> {
    // raw-sql: a unique job's conflict is decided by the partial unique index, which the ORM's insert cannot target
    const rows = await this.database
      .em()
      .execute(
        `insert into ${TABLE} (id, queue, job_key, input, origin, scope_id, scope_path, idempotency_key, unique_key, caused_by, status, attempts, run_at, lease, ` +
          "priority, scope_concurrency, throttle, batch_id, chain) " +
          "values (?, ?, ?, ?::jsonb, ?::jsonb, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?::jsonb) " +
          "on conflict (unique_key) where status in ('waiting', 'running') do nothing returning id",
        [
          job.id,
          this.storedQueue(job.queue),
          job.key,
          JSON.stringify(job.input ?? null),
          job.origin === undefined ? null : JSON.stringify(job.origin),
          job.scope?.id ?? null,
          job.scope?.path ?? null,
          job.idempotencyKey ?? null,
          job.uniqueKey === undefined ? null : this.stored(job.uniqueKey),
          job.causedBy ?? null,
          job.status,
          job.attempts,
          job.runAt,
          job.lease,
          job.priority ?? 0,
          job.scopeConcurrency ?? null,
          job.throttle === undefined ? null : JSON.stringify(job.throttle),
          job.batchId ?? null,
          job.chain === undefined ? null : JSON.stringify(job.chain),
        ],
      );
    return IDS.parse(rows).length > 0;
  }

  /**
   * Reserves the next due job of `queue` across owners, as `QueueDriver.reserve` describes: its id and owner.
   *
   * shortcut: the scope load is a lateral count per due row and two workers reserving at the same instant may each let
   * one job past a scope's cap; keep a per-scope running counter row when a queue holds tens of thousands of due jobs.
   */
  async reserve(queue: string | undefined, now: Date): Promise<JobClaim | undefined> {
    // raw-sql: the system function leases across owners with FOR UPDATE SKIP LOCKED (ADR 0148 d3), which no owner's
    // session may read; it hands back the id and owner only
    const [claim] = claimsOf(
      await this.database.em().execute(
        queue === undefined
          ? // No queue named: any queue of this driver's namespace, or, with none, any bare name (STA-3273).
            "select id, tenant_id from queue.reserve_job_in(?::varchar, ?::timestamptz)"
          : "select id, tenant_id from queue.reserve_job(?::varchar, ?::timestamptz)",
        [queue === undefined ? this.prefix : this.storedQueue(queue), now],
      ),
    );
    return claim;
  }

  /** Job `id` as the caller's isolation reads it (see `QueueDriver.load`). */
  async load(id: PublicId<"job">): Promise<QueuedJob | undefined> {
    // raw-sql: the job table has no model; one parameterised read under the caller's row-level security
    const [row] = ROWS.parse(
      await this.database.em().execute(`select ${COLUMNS} from ${TABLE} where id = ?`, [id]),
    );
    return row === undefined ? undefined : jobOf(row, this.prefix);
  }

  /** Makes job `id` wait again until `runAt`, keeping `error`. */
  async retry(id: PublicId<"job">, runAt: Date, error: JobError): Promise<void> {
    // raw-sql: the job table has no model; one parameterised update per outcome
    await this.database
      .em()
      .execute(
        `update ${TABLE} set status = 'waiting', run_at = ?, locked_until = null, last_error = ?::jsonb, ` +
          "updated_at = now() where id = ?",
        [runAt, JSON.stringify(error), id],
      );
  }

  /** Makes running job `id` wait again until `runAt`, giving back the attempt its reservation took. */
  async release(id: PublicId<"job">, runAt: Date): Promise<void> {
    // raw-sql: the job table has no model; one parameterised update per outcome
    await this.database
      .em()
      .execute(
        `update ${TABLE} set status = 'waiting', run_at = ?, locked_until = null, ` +
          "attempts = greatest(attempts - 1, 0), updated_at = now() where id = ?",
        [runAt, id],
      );
  }

  /** Moves job `id` to the dead letters, keeping `error`. */
  async deadLetter(id: PublicId<"job">, error: JobError): Promise<void> {
    // raw-sql: the job table has no model; one parameterised update per outcome
    await this.database
      .em()
      .execute(
        `update ${TABLE} set status = 'dead', locked_until = null, last_error = ?::jsonb, updated_at = now() ` +
          "where id = ?",
        [JSON.stringify(error), id],
      );
  }

  /** Deletes job `id` once it is done. */
  async remove(id: PublicId<"job">): Promise<void> {
    // raw-sql: the job table has no model; one parameterised delete
    await this.database.em().execute(`delete from ${TABLE} where id = ?`, [id]);
  }

  /** Lists up to `limit` dead-lettered jobs of `queue`, oldest first. */
  async deadLetters(queue: string | undefined, limit: number): Promise<readonly QueuedJob[]> {
    const filter =
      queue !== undefined
        ? " and queue = ?"
        : this.prefix === ""
          ? " and strpos(queue, ':') = 0"
          : " and starts_with(queue, ?)";
    const params =
      queue !== undefined
        ? [this.storedQueue(queue), limit]
        : this.prefix === ""
          ? [limit]
          : [this.prefix, limit];
    // raw-sql: the job table has no model; ids are UUIDv7, so ordering by id is queue order
    const rows = await this.database
      .em()
      .execute(
        `select ${COLUMNS} from ${TABLE} where status = 'dead'${filter} order by id limit ?`,
        params,
      );
    return ROWS.parse(rows).map((row) => jobOf(row, this.prefix));
  }

  /** Claims dead-lettered jobs across owners (see `QueueDriver.claimDead`). */
  async claimDead(options: {
    readonly queue?: string;
    readonly id?: PublicId<"job">;
    readonly limit: number;
  }): Promise<readonly JobClaim[]> {
    // raw-sql: the system function claims dead letters across owners (ids and owners); each loads in its owner
    return claimsOf(
      await this.database.em().execute(
        options.queue === undefined
          ? // No queue named: dead letters of this driver's namespace only, or of bare names with none.
            "select id, tenant_id from queue.claim_dead_jobs_in(?::varchar, ?::varchar, ?::integer)"
          : "select id, tenant_id from queue.claim_dead_jobs(?::varchar, ?::varchar, ?::integer)",
        [
          options.id ?? null,
          options.queue === undefined ? this.prefix : this.storedQueue(options.queue),
          options.limit,
        ],
      ),
    );
  }

  /** Makes dead job `id` wait again from `now`; `false` when it cannot. */
  async redrive(id: PublicId<"job">, now: Date): Promise<boolean> {
    // raw-sql: the unique-key guard is a correlated NOT EXISTS over every owner's live jobs, read through the system
    // function, which a typed filter cannot express
    const rows = await this.database
      .em()
      .execute(
        `update ${TABLE} as job set status = 'waiting', attempts = 0, run_at = ?, locked_until = null, ` +
          "updated_at = now() where job.id = ? and job.status = 'dead' and (job.unique_key is null or not exists " +
          "(select 1 from queue.unique_key_holders(job.unique_key))) returning job.id as id",
        [now, id],
      );
    return IDS.parse(rows).length > 0;
  }

  /** Stores `batch` in the batch table. */
  async openBatch(batch: JobBatch): Promise<void> {
    // raw-sql: the batch table has no model; one parameterised insert
    await this.database
      .em()
      .execute(`insert into ${BATCHES} (id, total, done, failed) values (?, ?, ?, ?)`, [
        batch.id,
        batch.total,
        batch.done,
        batch.failed,
      ]);
  }

  /** Counts one job of batch `id` as done or failed, atomically. */
  async settleBatch(id: string, failed: boolean): Promise<JobBatch | undefined> {
    const column = failed ? "failed" : "done";
    // raw-sql: an in-place increment, so concurrent workers never lose a count
    const rows = await this.database
      .em()
      .execute(
        `update ${BATCHES} set ${column} = ${column} + 1, updated_at = now() where id = ? ` +
          "returning id, total, done, failed",
        [id],
      );
    return batchOf(rows);
  }

  /** Batch `id`, if stored. */
  async batch(id: string): Promise<JobBatch | undefined> {
    // raw-sql: the batch table has no model; one parameterised select
    const rows = await this.database
      .em()
      .execute(`select id, total, done, failed from ${BATCHES} where id = ?`, [id]);
    return batchOf(rows);
  }

  /** A queue name or unique key as stored: with this driver's namespace. */
  private stored(name: string): string {
    return this.prefix + name;
  }

  /**
   * A queue name as stored. `:` separates a member's namespace from its queue names, so a name holding one would be read
   * as another member's queue (and never reserved by any driver): it is refused, as `queues()` refuses it.
   *
   * @throws TypeError when `name` holds a `:`.
   */
  private storedQueue(name: string): string {
    if (name.includes(":"))
      throw new TypeError(
        `A queue name holds no ":" (it separates the member namespace from the queue), got ${JSON.stringify(name)}`,
      );
    return this.stored(name);
  }
}
