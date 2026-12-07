/**
 * Stackra file contract:
 * Purpose: `runBackfill(type, session, options)`, the backfill runner: walks the backfill's table by its keyset column
 *          in batches of the rows still `pending` past the ledger's cursor, fills each batch (`set`, or the class's
 *          `apply`) and moves the cursor in the same transaction, pauses between batches, and returns its progress.
 *          A queue job calls it with `maxBatches` and queues itself again until `finished` (ADR 0159 d3).
 * Boundary: runs on the session it is given (`backfill` opens one in node). Each batch runs with `row_security` off
 *           (transaction-local), so it reads every tenant's rows or fails: a role that row-level security would filter
 *           (a `FORCE` table, a role neither superuser nor `BYPASSRLS`) gets SQLSTATE 42501 on its first batch, never
 *           an empty batch reported as finished. Each batch locks its ledger row first, so
 *           two workers on one backfill take turns and never fill the same batch twice; a crash loses at most the
 *           batch in flight, which rolls back with its cursor. A failed batch records its SQLSTATE or error class in
 *           the ledger, never its message (which can quote row values), and the error is rethrown. Every value a run
 *           handles (the backfill's key, the cursor, the batch's keys and size, the error code) travels as a bind
 *           parameter of a `?` placeholder; SQL text is only the ledger's constant name, fixed keywords, and the batch
 *           statements `Backfill` composed when the class was declared (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3: backfills run as queue jobs, batched and resumable); ADR 0334 (rule 4); ADR
 *                     0239 (FORCE row security on every tenant table); ADR 0160 (runtime SQL is parameterised).
 */
import { kindOf } from "@stackra/container";

import type { BackfillBase } from "#core/bases/backfill-base.base";
import { BACKFILL_LEDGER } from "#core/constants/backfill-ledger.constant";
import type { BackfillClass } from "#core/types/backfill-class.type";
import type { BackfillProgress } from "#core/types/backfill-progress.type";
import type { BackfillQuery } from "#core/types/backfill-query.type";
import type { BackfillSession } from "#core/types/backfill-session.type";
import type { RunBackfillOptions } from "#core/types/run-backfill-options.type";

/** The checked declaration `Backfill({ ... })` recorded, with the batch statements it composed. */
interface Declared {
  readonly key: string;
  readonly batch: number;
  readonly pause: number;
  readonly statements: {
    /** The first batch's keys; binds the batch size. */
    readonly first: string;
    /** A later batch's keys; binds the cursor and the batch size. */
    readonly next: string;
    /** The `set` update of a batch; binds its keys. Undefined when the class's `apply` fills the batches. */
    readonly fill: string | undefined;
    /** The predicate selecting a batch's rows, `"id" in (?)`; binds its keys. */
    readonly where: string;
  };
}

/** A keyset value as the ledger's text cursor: a date as its ISO instant, anything else as its string. */
function keyText(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

/** The ledger row of `key` as progress. */
function progressOf(key: string, row: Record<string, unknown> | undefined): BackfillProgress {
  const cursor = row?.["last_key"];
  return {
    key,
    rows: Number(row?.["rows_done"] ?? 0),
    batches: Number(row?.["batches"] ?? 0),
    cursor: cursor === null || cursor === undefined ? null : String(cursor),
    finished: row?.["finished_at"] !== null && row?.["finished_at"] !== undefined,
  };
}

/** The SQLSTATE of a database error, else its class name: never its message. */
function errorCode(error: unknown): string {
  const code = (error as { readonly code?: unknown } | null)?.code;
  if (typeof code === "string" && code !== "") return code;
  return error instanceof Error ? error.name : "Error";
}

/** Waits `ms` milliseconds. */
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Runs `type` on `session` until it reaches the end, `maxBatches` batches commit, or `signal` aborts.
 *
 * @throws TypeError when `type` is not a backfill; any error of a batch, after recording its code in the ledger.
 * @example
 * const { finished } = await runBackfill(FillOrderTotalsBackfill, session, { maxBatches: 100 });
 */
export async function runBackfill(
  type: BackfillClass,
  session: BackfillSession,
  options: RunBackfillOptions = {},
): Promise<BackfillProgress> {
  const kind = kindOf(type);
  if (kind?.kind !== "backfill") throw new TypeError(`${type.name} does not extend Backfill`);
  const declared = kind.options as unknown as Declared;
  const instance = Reflect.construct(type, []) as BackfillBase;
  const { key } = declared;
  /** Reads the backfill's ledger row as progress. */
  const progress = async (): Promise<BackfillProgress> =>
    progressOf(
      key,
      (
        await session.query(
          `select last_key, rows_done, batches, finished_at from ${BACKFILL_LEDGER} where key = ?`,
          [key],
        )
      )[0],
    );
  await session.query(
    `insert into ${BACKFILL_LEDGER} (key) values (?) on conflict (key) do nothing`,
    [key],
  );
  if (options.restart === true)
    await session.query(
      `update ${BACKFILL_LEDGER} set last_key = null, finished_at = null, updated_at = now() where key = ?`,
      [key],
    );
  const sleep = options.sleep ?? wait;
  let committed = 0;
  for (;;) {
    if (options.signal?.aborted === true) break;
    let filled: number;
    try {
      filled = await session.transaction(fillBatch);
    } catch (error) {
      await session.query(
        `update ${BACKFILL_LEDGER} set last_error = ?, updated_at = now() where key = ?`,
        [errorCode(error), key],
      );
      throw error;
    }
    if (filled > 0) {
      committed += 1;
      options.onBatch?.(await progress());
    }
    if (filled < declared.batch) break;
    if (options.maxBatches !== undefined && committed >= options.maxBatches) break;
    if (declared.pause > 0) await sleep(declared.pause);
  }
  return progress();

  /** One batch in its transaction: lock the ledger row, take the next pending rows, fill them, move the cursor. */
  async function fillBatch(query: BackfillQuery): Promise<number> {
    const { statements, batch } = declared;
    // raw-sql: off makes Postgres raise rather than filter, so a role row security would cut never sees "no rows left"
    await query("select set_config('row_security', 'off', true)");
    const [row] = await query(`select last_key from ${BACKFILL_LEDGER} where key = ? for update`, [
      key,
    ]);
    const cursor = row?.["last_key"];
    const rows =
      cursor === null || cursor === undefined
        ? await query(statements.first, [batch])
        : await query(statements.next, [cursor, batch]);
    const keys = rows.map((found) => found["key"]);
    const last = keys.at(-1);
    if (keys.length > 0) {
      if (statements.fill !== undefined) await query(statements.fill, [keys]);
      else await instance.apply({ keys, where: statements.where, params: [keys], execute: query });
    }
    // the cursor stays where it was when the batch is empty; finished_at is set by the batch that comes up short
    await query(
      `update ${BACKFILL_LEDGER} set last_key = coalesce(?, last_key), rows_done = rows_done + ?, batches = batches + ?, finished_at = case when ? then now() end, last_error = null, updated_at = now() where key = ?`,
      [
        last === undefined ? null : keyText(last),
        keys.length,
        keys.length > 0 ? 1 : 0,
        keys.length < batch,
        key,
      ],
    );
    return keys.length;
  }
}
