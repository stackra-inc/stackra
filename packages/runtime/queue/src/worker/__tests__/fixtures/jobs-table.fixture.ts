/**
 * Stackra file contract:
 * Purpose: `jobsTable()`, a stand-in `Database` for the `./worker` unit tests: an in-memory `queue.jobs` and
 *          `queue.job_batches` that answers each statement the `cloudflare_queues` driver sends (its own claim and state
 *          read, and the engine target's Postgres row store it composes: insert with the unique-key conflict, load,
 *          retry, release, dead letter, delete, the dead-letter list, `queue.reserve_job`, `queue.claim_dead_jobs` and
 *          their namespaced forms `queue.reserve_job_in` and `queue.claim_dead_jobs_in` (STA-3273),
 *          redrive and the batch counters) with the rows Postgres would, so the driver and the delivery protocol run
 *          end to end without a database. Every statement is also recorded in order (`log`), beside each publish the
 *          tests note, so a test can check what was written before what was sent.
 * Boundary: test only. It matches statements by their fixed text and keeps no tenant: row-level security, the real SQL
 *           and the system functions run in the integration tier against Postgres (`*.int.test.ts`). A statement it
 *           does not know throws, naming it, so a driver change cannot pass unnoticed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0542 (decision 4); ADR 0148 (decisions 1 and 3).
 */
import { Duration } from "@stackra/contracts";
import type { Database } from "@stackra/database";

/** One stored row of `queue.jobs`, as Postgres keeps it. */
interface JobRow {
  id: string;
  queue: string;
  job_key: string;
  input: unknown;
  origin: Record<string, unknown> | null;
  scope_id: string | null;
  scope_path: string | null;
  idempotency_key: string | null;
  unique_key: string | null;
  caused_by: string | null;
  status: "waiting" | "running" | "dead";
  attempts: number;
  run_at: Date;
  lease: string;
  last_error: { code: string; message: string } | null;
  priority: number;
  scope_concurrency: number | null;
  throttle: { perMinute: number; key: string } | null;
  batch_id: string | null;
  chain: { key: string; input: unknown }[] | null;
  locked_until: Date | null;
}

/** The stand-in database and what it holds. */
interface JobsTable {
  readonly database: Database;
  readonly rows: Map<string, JobRow>;
  readonly batches: Map<string, { id: string; total: number; done: number; failed: number }>;
  /** Every statement (`sql:<first words>`) and every noted publish, in order. */
  readonly log: string[];
}

/** A row as the driver reads it back (the columns of `JOB_TABLE.columns`, without the lease column). */
function read(row: JobRow): Omit<JobRow, "locked_until"> {
  const { locked_until: _held, ...columns } = row;
  return structuredClone(columns);
}

/** JSON text, or null. */
function parsed(text: unknown): never {
  return (text === null || text === undefined ? null : JSON.parse(String(text))) as never;
}

/** Whether `row` is due at `at`: waiting and due, or running with its lease lapsed. */
function due(row: JobRow, at: Date): boolean {
  return (
    (row.status === "waiting" && row.run_at.getTime() <= at.getTime()) ||
    (row.status === "running" &&
      row.locked_until !== null &&
      row.locked_until.getTime() <= at.getTime())
  );
}

/**
 * The rows `queue.reserve_job` and `queue.claim_dead_jobs` consider: those of `queue`, or every row when it is null.
 *
 * @param queue - the stored queue name the statement names, or null for any queue.
 * @returns whether a row is in that queue.
 */
function isQueue(queue: string | null): (row: JobRow) => boolean {
  return (row) => queue === null || row.queue === queue;
}

/**
 * The rows the namespaced functions consider, as migration 0004's SQL does: a queue whose name starts with
 * `namespace` (`<member>:`), or, with an empty namespace, a bare queue name with no `:` at all.
 *
 * @param namespace - the driver's namespace prefix, or "" for none.
 * @returns whether a row is in that namespace.
 */
function inNamespace(namespace: string): (row: JobRow) => boolean {
  return (row) => (namespace === "" ? !row.queue.includes(":") : row.queue.startsWith(namespace));
}

/**
 * A fresh, empty stand-in database.
 *
 * @example
 * const { database, rows } = jobsTable();
 */
export function jobsTable(): JobsTable {
  const rows = new Map<string, JobRow>();
  const batches = new Map<string, { id: string; total: number; done: number; failed: number }>();
  const log: string[] = [];
  const lease = (row: JobRow, from: Date): Date =>
    new Date(from.getTime() + Duration.toMilliseconds(row.lease as Duration));
  const execute = async (sql: string, params: readonly unknown[] = []): Promise<unknown[]> => {
    log.push(`sql:${sql.split(" ").slice(0, 3).join(" ")}`);
    if (sql.startsWith('insert into "queue"."jobs"')) {
      const [id, queue, key, input, origin, scopeId, scopePath, idempotency, unique, causedBy] =
        params as string[];
      const held = [...rows.values()].some(
        (row) => unique !== null && row.unique_key === unique && row.status !== "dead",
      );
      if (held) return [];
      rows.set(id as string, {
        id: id as string,
        queue: queue as string,
        job_key: key as string,
        input: parsed(input),
        origin: parsed(origin),
        scope_id: scopeId ?? null,
        scope_path: scopePath ?? null,
        idempotency_key: idempotency ?? null,
        unique_key: unique ?? null,
        caused_by: causedBy ?? null,
        status: params[10] as JobRow["status"],
        attempts: params[11] as number,
        run_at: new Date(params[12] as Date),
        lease: params[13] as string,
        last_error: null,
        priority: params[14] as number,
        scope_concurrency: (params[15] as number | null) ?? null,
        throttle: parsed(params[16]),
        batch_id: (params[17] as string | null) ?? null,
        chain: parsed(params[18]),
        locked_until: null,
      });
      return [{ id }];
    }
    if (sql.includes("queue.reserve_job(") || sql.includes("queue.reserve_job_in(")) {
      const [queue, at] = params as [string | null, Date];
      // The namespaced form takes a namespace (`<member>:`, or "" for bare names), the other one queue name.
      const named = sql.includes("queue.reserve_job_in(")
        ? inNamespace(queue ?? "")
        : isQueue(queue);
      const [row] = [...rows.values()]
        .filter((candidate) => named(candidate) && due(candidate, at))
        .toSorted((a, b) => b.priority - a.priority || a.run_at.getTime() - b.run_at.getTime());
      if (row === undefined) return [];
      Object.assign(row, {
        status: "running",
        attempts: row.attempts + 1,
        locked_until: lease(row, at),
      });
      return [{ id: row.id, tenant_id: null }];
    }
    if (sql.includes("queue.claim_dead_jobs(") || sql.includes("queue.claim_dead_jobs_in(")) {
      const [id, queue, limit] = params as [string | null, string | null, number];
      const named = sql.includes("queue.claim_dead_jobs_in(")
        ? inNamespace(queue ?? "")
        : isQueue(queue);
      return [...rows.values()]
        .filter((row) => row.status === "dead" && (id === null || row.id === id) && named(row))
        .toSorted((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, limit)
        .map((row) => ({ id: row.id, tenant_id: null }));
    }
    if (sql.startsWith(`update "queue"."jobs" set status = 'running'`)) {
      const [at, id] = params as [Date, string];
      const row = rows.get(id);
      if (row === undefined || !due(row, at)) return [];
      Object.assign(row, {
        status: "running",
        attempts: row.attempts + 1,
        locked_until: lease(row, at),
      });
      return [read(row)];
    }
    if (sql.startsWith("select status, run_at, locked_until")) {
      const row = rows.get(params[0] as string);
      return row === undefined
        ? []
        : [{ status: row.status, run_at: row.run_at, locked_until: row.locked_until }];
    }
    if (sql.startsWith("select") && sql.includes("where status = 'dead'")) {
      const queue = params.length === 2 ? (params[0] as string) : undefined;
      const limit = params.at(-1) as number;
      return [...rows.values()]
        .filter((row) => row.status === "dead" && (queue === undefined || row.queue === queue))
        .toSorted((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, limit)
        .map(read);
    }
    if (sql.startsWith("select") && sql.endsWith('from "queue"."jobs" where id = ?')) {
      const row = rows.get(params[0] as string);
      return row === undefined ? [] : [read(row)];
    }
    if (sql.includes("as job set status = 'waiting', attempts = 0")) {
      const [at, id] = params as [Date, string];
      const row = rows.get(id);
      const held =
        row?.unique_key !== null &&
        [...rows.values()].some(
          (other) =>
            other !== row && other.unique_key === row?.unique_key && other.status !== "dead",
        );
      if (row?.status !== "dead" || held) return [];
      Object.assign(row, {
        status: "waiting",
        attempts: 0,
        run_at: new Date(at),
        locked_until: null,
      });
      return [{ id }];
    }
    if (sql.includes("set status = 'waiting'") && sql.includes("last_error")) {
      const [at, error, id] = params as [Date, string, string];
      const row = rows.get(id);
      if (row !== undefined)
        Object.assign(row, {
          status: "waiting",
          run_at: new Date(at),
          locked_until: null,
          last_error: parsed(error),
        });
      return [];
    }
    if (sql.includes("set status = 'waiting'") && sql.includes("greatest(attempts - 1, 0)")) {
      const [at, id] = params as [Date, string];
      const row = rows.get(id);
      if (row !== undefined)
        Object.assign(row, {
          status: "waiting",
          run_at: new Date(at),
          locked_until: null,
          attempts: Math.max(row.attempts - 1, 0),
        });
      return [];
    }
    if (sql.includes("set status = 'dead'")) {
      const [error, id] = params as [string, string];
      const row = rows.get(id);
      if (row !== undefined)
        Object.assign(row, { status: "dead", locked_until: null, last_error: parsed(error) });
      return [];
    }
    if (sql.startsWith('delete from "queue"."jobs"')) {
      rows.delete(params[0] as string);
      return [];
    }
    if (sql.startsWith('insert into "queue"."job_batches"')) {
      const [id, total, done, failed] = params as [string, number, number, number];
      batches.set(id, { id, total, done, failed });
      return [];
    }
    if (sql.startsWith('update "queue"."job_batches"')) {
      const batch = batches.get(params[0] as string);
      if (batch === undefined) return [];
      if (sql.includes("set failed")) batch.failed += 1;
      else batch.done += 1;
      return [{ ...batch }];
    }
    if (sql.startsWith("select id, total, done, failed")) {
      const batch = batches.get(params[0] as string);
      return batch === undefined ? [] : [{ ...batch }];
    }
    throw new Error(`jobsTable: unscripted statement: ${sql}`);
  };
  return { database: { em: () => ({ execute }) } as unknown as Database, rows, batches, log };
}
