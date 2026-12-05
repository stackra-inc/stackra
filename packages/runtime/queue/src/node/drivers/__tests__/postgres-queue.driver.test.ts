/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresQueueDriver`: one statement per method on the running context's entity manager,
 *          every value a bound parameter (input, origin and failure as JSON), a reservation and a dead-letter claim
 *          through their system functions answering ids and owners (none for a platform job), a unique conflict read
 *          as `false`, a load reading the row back into a job (scope, origin, keys and failure), redrive guarded by the
 *          unique key read through `queue.unique_key_holders`, the fairness columns written and read back, a throttle
 *          release that gives the attempt back, batches counted in place, and a namespaced member's queue names and
 *          unique keys stored as `<namespace>:<name>` and read back bare (STA-3273). The fair pick's SQL is the migration's
 *          (`queue.reserve_job`), tested there and in the integration tier.
 * Boundary: test only; a stand-in entity manager records each statement and answers fixed rows, so no database runs.
 *           The SQL itself runs in the integration tier.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0148 (decisions 1 and 3); ADR 0160.
 */
import { Duration } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import type { QueueConfig } from "#config/queue.config";
import { JobStatus, QueueDriver } from "#contracts/index";
import type { QueuedJob } from "#contracts/index";
import { PostgresQueueDriver } from "#node/drivers/postgres-queue.driver";

const NOON = new Date(Date.UTC(2026, 9, 24, 12));

/** One recorded statement. */
interface Statement {
  readonly sql: string;
  readonly params: readonly unknown[];
}

/** A stored row of `queue.jobs`. */
const ROW = {
  id: "job_a",
  queue: "delivery",
  job_key: "messages.message.deliver@1",
  input: { messageId: "msg_1" },
  origin: { kind: "service", id: "svc_commerce" },
  scope_id: "scp_1",
  scope_path: "platform.acme",
  idempotency_key: "k1",
  unique_key: null,
  caused_by: "call-1",
  status: "running",
  attempts: 1,
  run_at: NOON,
  lease: "PT6M",
  last_error: null,
  priority: 0,
  scope_concurrency: null,
  throttle: null,
  batch_id: null,
  chain: null,
};

/** A database whose entity manager records each statement and answers `rows`. */
function databaseWith(rows: readonly object[] = []) {
  const statements: Statement[] = [];
  const em = {
    execute: async (sql: string, params: readonly unknown[] = []) => {
      statements.push({ sql, params });
      return rows;
    },
  };
  return { database: { em: () => em } as unknown as Database, statements };
}

/** A job to push. */
const job: QueuedJob = {
  id: "job_a",
  queue: "delivery",
  key: "messages.message.deliver@1",
  input: { messageId: "msg_1" },
  origin: { kind: "service", id: "svc_commerce" },
  scope: { id: "scp_1", path: "platform.acme" },
  uniqueKey: "messages.message.deliver@1:scp_1",
  status: JobStatus.Waiting,
  attempts: 0,
  runAt: NOON,
  lease: Duration.minutes(6),
};

/** Asserts every statement binds its values: one placeholder per parameter, no value in the text. */
function expectBound(statements: readonly Statement[]): void {
  for (const statement of statements) {
    expect(statement.sql.split("?")).toHaveLength(statement.params.length + 1);
    for (const value of ["job_a", "msg_1", "delivery", "scp_1", "svc_commerce"])
      expect(statement.sql).not.toContain(value);
  }
}

describe(PostgresQueueDriver, () => {
  it("is a QueueDriver", () => {
    expect(new PostgresQueueDriver({} as Database)).toBeInstanceOf(QueueDriver);
  });

  it("inserts a job with every value bound, input and origin as JSON", async () => {
    const { database, statements } = databaseWith([{ id: "job_a" }]);
    await expect(new PostgresQueueDriver(database).push(job)).resolves.toBe(true);
    const [insert] = statements;
    expect(insert?.sql).toContain('insert into "queue"."jobs"');
    expect(insert?.sql).toContain(
      "on conflict (unique_key) where status in ('waiting', 'running')",
    );
    expect(insert?.params).toEqual([
      "job_a",
      "delivery",
      "messages.message.deliver@1",
      '{"messageId":"msg_1"}',
      '{"kind":"service","id":"svc_commerce"}',
      "scp_1",
      "platform.acme",
      null,
      "messages.message.deliver@1:scp_1",
      null,
      "waiting",
      0,
      NOON,
      "PT6M",
      0,
      null,
      null,
      null,
      null,
    ]);
    expectBound(statements);
  });

  it("keeps a namespaced member's queue names and unique keys apart, and reads them back bare", async () => {
    const config = { namespace: "digest" } as QueueConfig;
    const pushed = databaseWith([{ id: "job_a" }]);
    await new PostgresQueueDriver(pushed.database, config).push(job);
    expect(pushed.statements[0]?.params[1]).toBe("digest:delivery");
    expect(pushed.statements[0]?.params[8]).toBe("digest:messages.message.deliver@1:scp_1");
    const reserved = databaseWith([]);
    const driver = new PostgresQueueDriver(reserved.database, config);
    await driver.reserve("delivery", NOON);
    await driver.reserve(undefined, NOON);
    // a named queue in its namespace; with none named, any queue of the namespace (round 6)
    expect(reserved.statements.map((statement) => statement.params[0])).toEqual([
      "digest:delivery",
      "digest:",
    ]);
    expect(reserved.statements[1]?.sql).toBe(
      "select id, tenant_id from queue.reserve_job_in(?::varchar, ?::timestamptz)",
    );
    const loaded = databaseWith([
      { ...ROW, queue: "digest:delivery", unique_key: "digest:messages.message.deliver@1:scp_1" },
    ]);
    const read = await new PostgresQueueDriver(loaded.database, config).load("job_a");
    expect(read?.queue).toBe("delivery");
    expect(read?.uniqueKey).toBe("messages.message.deliver@1:scp_1");
    const listed = databaseWith([]);
    await new PostgresQueueDriver(listed.database, config).deadLetters(undefined, 5);
    expect(listed.statements[0]?.sql).toContain("starts_with(queue, ?)");
    expect(listed.statements[0]?.params).toEqual(["digest:", 5]);
    // without a namespace, a dead-letter list of no queue keeps to bare names
    const bare = databaseWith([]);
    await new PostgresQueueDriver(bare.database).deadLetters(undefined, 5);
    expect(bare.statements[0]?.sql).toContain("strpos(queue, ':') = 0");
    // and a push keeps the name as it is
    const plain = databaseWith([{ id: "job_a" }]);
    await new PostgresQueueDriver(plain.database).push(job);
    expect(plain.statements[0]?.params[1]).toBe("delivery");
  });

  it("refuses a queue name that holds the namespace separator (round 7)", async () => {
    const { database, statements } = databaseWith([]);
    const driver = new PostgresQueueDriver(database, { namespace: "digest" } as QueueConfig);
    await expect(driver.push({ ...job, queue: "example:delivery" })).rejects.toThrow(
      /holds no ":"/,
    );
    await expect(driver.reserve("a:b", NOON)).rejects.toThrow(TypeError);
    await expect(driver.deadLetters("a:b", 5)).rejects.toThrow(TypeError);
    await expect(driver.claimDead({ queue: "a:b", limit: 1 })).rejects.toThrow(TypeError);
    expect(statements).toEqual([]);
    // a unique key may hold one
    const pushed = databaseWith([{ id: "job_a" }]);
    await new PostgresQueueDriver(pushed.database).push({ ...job, uniqueKey: "touch.run:minute" });
    expect(pushed.statements[0]?.params[8]).toBe("touch.run:minute");
  });

  it("writes and reads back the fairness columns", async () => {
    const { database, statements } = databaseWith([
      {
        ...ROW,
        priority: 5,
        scope_concurrency: 2,
        throttle: { perMinute: 60, key: "stripe" },
        batch_id: "jbt_1",
        chain: [{ key: "card.receipt", input: { cardId: "crd_1" } }],
      },
    ]);
    const driver = new PostgresQueueDriver(database);
    await driver.push({
      ...job,
      priority: 5,
      scopeConcurrency: 2,
      throttle: { perMinute: 60, key: "stripe" },
      batchId: "jbt_1",
      chain: [{ key: "card.receipt", input: { cardId: "crd_1" } }],
    });
    expect(statements[0]?.params.slice(-5)).toEqual([
      5,
      2,
      '{"perMinute":60,"key":"stripe"}',
      "jbt_1",
      '[{"key":"card.receipt","input":{"cardId":"crd_1"}}]',
    ]);
    expect(await driver.load("job_a")).toMatchObject({
      priority: 5,
      scopeConcurrency: 2,
      throttle: { perMinute: 60, key: "stripe" },
      batchId: "jbt_1",
      chain: [{ key: "card.receipt", input: { cardId: "crd_1" } }],
    });
  });

  it("releases a throttled job with its attempt given back", async () => {
    const { database, statements } = databaseWith([]);
    await new PostgresQueueDriver(database).release("job_a", NOON);
    expect(statements[0]?.sql).toContain("attempts = greatest(attempts - 1, 0)");
    expect(statements[0]?.params).toEqual([NOON, "job_a"]);
    expectBound(statements);
  });

  it("opens, settles and reads a batch with bound values", async () => {
    const batch = { id: "jbt_1", total: 3, done: 1, failed: 0 };
    const { database, statements } = databaseWith([batch]);
    const driver = new PostgresQueueDriver(database);
    await driver.openBatch({ ...batch, done: 0 });
    await expect(driver.settleBatch("jbt_1", false)).resolves.toEqual(batch);
    await driver.settleBatch("jbt_1", true);
    await expect(driver.batch("jbt_1")).resolves.toEqual(batch);
    expect(statements[0]?.params).toEqual(["jbt_1", 3, 0, 0]);
    expect(statements[1]?.sql).toContain("done = done + 1");
    expect(statements[2]?.sql).toContain("failed = failed + 1");
    expect(statements[3]?.params).toEqual(["jbt_1"]);
    expectBound(statements);
  });

  it("reads a unique conflict as false", async () => {
    const { database } = databaseWith([]);
    await expect(new PostgresQueueDriver(database).push(job)).resolves.toBe(false);
  });

  it("reserves through the system function, filtered by queue only when one is named, as a claim", async () => {
    const { database, statements } = databaseWith([{ id: "job_a", tenant_id: "scp_acme" }]);
    const driver = new PostgresQueueDriver(database);
    expect(await driver.reserve("delivery", NOON)).toEqual({ id: "job_a", ownerId: "scp_acme" });
    await driver.reserve(undefined, NOON);
    const [named, any] = statements;
    expect(named?.sql).toBe(
      "select id, tenant_id from queue.reserve_job(?::varchar, ?::timestamptz)",
    );
    expect(named?.params).toEqual(["delivery", NOON]);
    // no queue named: only bare names, never a namespaced member's jobs (round 6)
    expect(any?.sql).toBe(
      "select id, tenant_id from queue.reserve_job_in(?::varchar, ?::timestamptz)",
    );
    expect(any?.params).toEqual(["", NOON]);
    expectBound(statements);
  });

  it("claims a platform job with no owner", async () => {
    const { database } = databaseWith([{ id: "job_a", tenant_id: null }]);
    expect(await new PostgresQueueDriver(database).reserve(undefined, NOON)).toEqual({
      id: "job_a",
    });
  });

  it("loads a job under the caller's row security and reads the row back", async () => {
    const { database, statements } = databaseWith([ROW]);
    expect(await new PostgresQueueDriver(database).load("job_a")).toEqual({
      id: "job_a",
      queue: "delivery",
      key: "messages.message.deliver@1",
      input: { messageId: "msg_1" },
      origin: { kind: "service", id: "svc_commerce" },
      scope: { id: "scp_1", path: "platform.acme" },
      idempotencyKey: "k1",
      causedBy: "call-1",
      status: JobStatus.Running,
      attempts: 1,
      runAt: NOON,
      lease: "PT6M",
    });
    expect(statements[0]?.sql).toContain('from "queue"."jobs" where id = ?');
    expect(statements[0]?.params).toEqual(["job_a"]);
    const gone = databaseWith([]);
    await expect(new PostgresQueueDriver(gone.database).load("job_a")).resolves.toBeUndefined();
  });

  it("claims dead letters through the system function by id, queue and limit", async () => {
    const { database, statements } = databaseWith([
      { id: "job_a", tenant_id: "scp_acme" },
      { id: "job_b", tenant_id: null },
    ]);
    const driver = new PostgresQueueDriver(database);
    expect(await driver.claimDead({ queue: "delivery", limit: 10 })).toEqual([
      { id: "job_a", ownerId: "scp_acme" },
      { id: "job_b" },
    ]);
    await driver.claimDead({ id: "job_a", limit: 1 });
    expect(statements[0]?.sql).toBe(
      "select id, tenant_id from queue.claim_dead_jobs(?::varchar, ?::varchar, ?::integer)",
    );
    // no queue named: the dead letters of bare names only (round 6)
    expect(statements[1]?.sql).toBe(
      "select id, tenant_id from queue.claim_dead_jobs_in(?::varchar, ?::varchar, ?::integer)",
    );
    expect(statements.map((statement) => statement.params)).toEqual([
      [null, "delivery", 10],
      ["job_a", "", 1],
    ]);
    expectBound(statements);
  });

  it("finds nothing due as undefined", async () => {
    const { database } = databaseWith([]);
    await expect(
      new PostgresQueueDriver(database).reserve(undefined, NOON),
    ).resolves.toBeUndefined();
  });

  it("records a retry, a dead letter and a removal with bound values", async () => {
    const { database, statements } = databaseWith([]);
    const driver = new PostgresQueueDriver(database);
    const failure = { code: "provider_unavailable", message: "provider_unavailable" };
    await driver.retry("job_a", NOON, failure);
    await driver.deadLetter("job_a", failure);
    await driver.remove("job_a");
    expect(statements.map((statement) => statement.params)).toEqual([
      [NOON, JSON.stringify(failure), "job_a"],
      [JSON.stringify(failure), "job_a"],
      ["job_a"],
    ]);
    expect(statements[1]?.sql).toContain("status = 'dead'");
    expect(statements[2]?.sql).toContain('delete from "queue"."jobs"');
    expectBound(statements);
  });

  it("lists dead letters by queue in queue order, up to the limit", async () => {
    const { database, statements } = databaseWith([
      { ...ROW, status: "dead", last_error: { code: "internal", message: "boom" } },
    ]);
    const driver = new PostgresQueueDriver(database);
    const [dead] = await driver.deadLetters("delivery", 10);
    expect(dead).toMatchObject({ status: JobStatus.Dead, lastError: { code: "internal" } });
    await driver.deadLetters(undefined, 5);
    expect(statements.map((statement) => statement.params)).toEqual([["delivery", 10], [5]]);
    expect(statements[0]?.sql).toContain("order by id limit ?");
    expectBound(statements);
  });

  it("redrives a dead job only when no live job holds its unique key", async () => {
    const redriven = databaseWith([{ id: "job_a" }]);
    await expect(new PostgresQueueDriver(redriven.database).redrive("job_a", NOON)).resolves.toBe(
      true,
    );
    expect(redriven.statements[0]?.sql).toContain(
      "not exists (select 1 from queue.unique_key_holders(job.unique_key))",
    );
    expect(redriven.statements[0]?.params).toEqual([NOON, "job_a"]);
    expectBound(redriven.statements);
    const refused = databaseWith([]);
    await expect(new PostgresQueueDriver(refused.database).redrive("job_a", NOON)).resolves.toBe(
      false,
    );
  });
});
