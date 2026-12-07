/**
 * Stackra file contract:
 * Purpose: unit tests of `runBackfill` on a real Postgres engine (PGlite) with the ledger of migration
 *          `database.0009_create_backfill_runs`: a `set` backfill fills every pending row in keyset batches and records
 *          its progress; `maxBatches` hands back unfinished and the next run resumes at the cursor; rows written past
 *          the cursor are reached by a later run and `restart` walks from the first row again; an `apply` backfill gets
 *          the batch's keys and its predicate with the values it binds; a failed batch rolls back with its cursor and
 *          records only its SQLSTATE; a role that row-level security would filter fails on its first batch instead of
 *          finishing with no rows; the pause runs between batches; a class of another kind, or one with neither `set`
 *          nor `apply`, is refused; and every value (the key, the cursor, the batch's keys, the error code) reaches
 *          Postgres as a bound parameter, never in a statement's text, so a key holding SQL is only a value
 *          (STA-1406).
 * Boundary: test only; an in-memory PGlite stands in for the direct connection `backfill` opens in node. The session
 *           numbers the `?` placeholders as MikroORM fills them (an array spreads into one per element) and PGlite
 *           binds each value natively, so no value is ever written into the text it runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0159 (decision 3: backfills run as queue jobs, batched and resumable); ADR 0022.
 */
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { Backfill } from "#core/bases/backfill.base";
import { compileMigration } from "#core/functions/compile-migration.function";
import { runBackfill } from "#core/functions/run-backfill.function";
import type { BackfillBatch } from "#core/types/backfill-batch.type";
import type { BackfillClass } from "#core/types/backfill-class.type";
import type { BackfillSession } from "#core/types/backfill-session.type";
import { CreateBackfillRunsMigration } from "#node/database/migrations/0009-create-backfill-runs.migration";

/**
 * The budget of one test here: booting PGlite (a WebAssembly Postgres) takes most of a test's time, and on a loaded
 * build box it can take several seconds, past vitest's 5 s default. Every engine is closed after its test, so a slow
 * boot is the only thing this covers; no test waits on another's engine.
 */
const PGLITE_TEST_TIMEOUT_MS = 60_000;

/** The engines this file's current test opened; each test closes its own, so no WebAssembly heap outlives it. */
const opened: PGlite[] = [];

/** A fresh in-memory PGlite for this test only, closed after it. */
function freshPglite(options?: ConstructorParameters<typeof PGlite>[0]): PGlite {
  const pg = new PGlite(options);
  opened.push(pg);
  return pg;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((pg) => pg.close()));
});

/** A PGlite with the ledger and `shop.orders`, five rows whose totals are unset. */
async function database(): Promise<PGlite> {
  const pg = freshPglite();
  const { steps } = compileMigration(CreateBackfillRunsMigration, {
    schema: "database",
    createsSchema: true,
  });
  for (const step of steps) await pg.exec(step.sql.map((statement) => `${statement};\n`).join(""));
  await pg.exec(`
    create schema shop;
    create table shop.orders (id text primary key, subtotal bigint not null, tax bigint not null, total bigint);
    insert into shop.orders select 'ord_' || n, n * 10, n, null from generate_series(1, 5) n;
  `);
  return pg;
}

/** A statement a session ran: its text and the values bound to its placeholders. */
interface Ran {
  readonly sql: string;
  readonly params: readonly unknown[];
}

/**
 * `sql` with each `?` numbered (`$1`, `$2`, …) and its values in order, an array value spreading into one placeholder
 * per element, as MikroORM's `execute(sql, params)` fills an `in (?)` list.
 *
 * @throws Error when the placeholders and the values do not pair up.
 */
function numbered(sql: string, params: readonly unknown[]): { text: string; values: unknown[] } {
  const [head = "", ...rest] = sql.split("?");
  if (rest.length !== params.length)
    throw new Error(`${rest.length} placeholders for ${params.length} values in ${sql}`);
  const values: unknown[] = [];
  let text = head;
  rest.forEach((tail, index) => {
    const value = params[index];
    const list: readonly unknown[] = Array.isArray(value) ? value : [value];
    const marks = list.map((item) => {
      values.push(item);
      return `$${values.length}`;
    });
    text += marks.join(", ") + tail;
  });
  return { text, values };
}

/** What runs a numbered statement: PGlite, or one of its transactions. */
interface Queryable {
  readonly query: <T>(sql: string, params?: unknown[]) => Promise<{ readonly rows: T[] }>;
}

/** `pg` as a backfill session, binding every value natively; `ran` collects each statement with its values. */
function sessionOf(pg: PGlite, ran: Ran[] = []): BackfillSession {
  const on =
    (db: Queryable) =>
    async (sql: string, params: readonly unknown[] = []) => {
      ran.push({ sql, params });
      const { text, values } = numbered(sql, params);
      return (await db.query<Record<string, unknown>>(text, values)).rows;
    };
  return {
    query: on(pg),
    transaction: (run) => pg.transaction((tx) => run(on(tx))),
  };
}

/** The ledger row of `key`. */
const ledgerOf = async (pg: PGlite, key: string) =>
  (
    await pg.query(
      "select last_key, rows_done::int as rows_done, batches, finished_at is not null as finished, last_error from database.backfill_runs where key = $1",
      [key],
    )
  ).rows[0];

/** A sleep that returns at once. */
const noSleep = async (): Promise<void> => undefined;

class FillTotalsBackfill extends Backfill({
  key: "shop.fill_totals",
  table: "shop.orders",
  pending: "total is null",
  set: "total = subtotal + tax",
  batch: 2,
  pause: 25,
}) {}

describe(runBackfill, { timeout: PGLITE_TEST_TIMEOUT_MS }, () => {
  it("fills every pending row in keyset batches and records its progress", async () => {
    const pg = await database();
    const pauses: number[] = [];
    const seen: number[] = [];
    const progress = await runBackfill(FillTotalsBackfill, sessionOf(pg), {
      sleep: async (ms) => {
        pauses.push(ms);
      },
      onBatch: (batch) => seen.push(batch.rows),
    });
    expect(progress).toEqual({
      key: "shop.fill_totals",
      rows: 5,
      batches: 3,
      cursor: "ord_5",
      finished: true,
    });
    expect(seen).toEqual([2, 4, 5]);
    // a pause between full batches, none after the last
    expect(pauses).toEqual([25, 25]);
    expect(
      (await pg.query("select total::int as total from shop.orders order by id")).rows,
    ).toEqual([11, 22, 33, 44, 55].map((total) => ({ total })));
    expect(await ledgerOf(pg, "shop.fill_totals")).toEqual({
      last_key: "ord_5",
      rows_done: 5,
      batches: 3,
      finished: true,
      last_error: null,
    });
  });

  it("hands back after maxBatches and resumes at the cursor on the next run", async () => {
    const pg = await database();
    const first = await runBackfill(FillTotalsBackfill, sessionOf(pg), {
      maxBatches: 1,
      sleep: noSleep,
    });
    expect(first).toMatchObject({ rows: 2, batches: 1, cursor: "ord_2", finished: false });
    expect(
      (await pg.query("select count(*)::int as n from shop.orders where total is null")).rows,
    ).toEqual([{ n: 3 }]);
    const second = await runBackfill(FillTotalsBackfill, sessionOf(pg), { sleep: noSleep });
    expect(second).toMatchObject({ rows: 5, batches: 3, cursor: "ord_5", finished: true });
  });

  it("reaches rows written past the cursor on a later run, and walks from the start on restart", async () => {
    const pg = await database();
    await runBackfill(FillTotalsBackfill, sessionOf(pg), { sleep: noSleep });
    // the release before the expand still writes rows without a total: one past the cursor, one behind it
    await pg.exec(
      "insert into shop.orders values ('ord_6', 60, 6, null); update shop.orders set total = null where id = 'ord_1'",
    );
    const later = await runBackfill(FillTotalsBackfill, sessionOf(pg), { sleep: noSleep });
    expect(later).toMatchObject({ rows: 6, cursor: "ord_6", finished: true });
    expect((await pg.query("select id from shop.orders where total is null")).rows).toEqual([
      { id: "ord_1" },
    ]);
    const restarted = await runBackfill(FillTotalsBackfill, sessionOf(pg), {
      restart: true,
      sleep: noSleep,
    });
    expect(restarted).toMatchObject({ rows: 7, finished: true });
    expect(
      (await pg.query("select count(*)::int as n from shop.orders where total is null")).rows,
    ).toEqual([{ n: 0 }]);
  });

  it("hands an apply backfill the batch's keys and a predicate selecting them, with the values it binds", async () => {
    const pg = await database();
    const batches: (readonly unknown[])[] = [];
    const predicates: { where: string; params: readonly unknown[] }[] = [];
    class TaxOnlyBackfill extends Backfill({
      key: "shop.tax_only",
      table: "shop.orders",
      pending: "total is null",
      batch: 3,
    }) {
      override async apply(batch: BackfillBatch): Promise<void> {
        batches.push(batch.keys);
        predicates.push({ where: batch.where, params: batch.params });
        await batch.execute(
          `update shop.orders set total = tax where ${batch.where}`,
          batch.params,
        );
      }
    }
    await runBackfill(TaxOnlyBackfill, sessionOf(pg));
    expect(batches).toEqual([
      ["ord_1", "ord_2", "ord_3"],
      ["ord_4", "ord_5"],
    ]);
    // the predicate is fixed by the declaration; the keys are only ever its bound value
    expect(predicates).toEqual([
      { where: '"id" in (?)', params: [["ord_1", "ord_2", "ord_3"]] },
      { where: '"id" in (?)', params: [["ord_4", "ord_5"]] },
    ]);
    expect(
      (await pg.query("select total::int as total from shop.orders order by id")).rows,
    ).toEqual([1, 2, 3, 4, 5].map((total) => ({ total })));
  });

  it("rolls a failed batch back with its cursor and records only its SQLSTATE", async () => {
    const pg = await database();
    await pg.exec("update shop.orders set tax = -1 where id = 'ord_3'");
    class CheckedBackfill extends Backfill({
      key: "shop.checked",
      table: "shop.orders",
      pending: "total is null",
      set: "total = (subtotal / greatest(tax, 0))::bigint",
      batch: 2,
    }) {}
    await expect(runBackfill(CheckedBackfill, sessionOf(pg))).rejects.toThrow(/division by zero/);
    expect(await ledgerOf(pg, "shop.checked")).toEqual({
      last_key: "ord_2",
      rows_done: 2,
      batches: 1,
      finished: false,
      last_error: "22012",
    });
    expect(
      (await pg.query("select id from shop.orders where total is null order by id")).rows,
    ).toEqual([{ id: "ord_3" }, { id: "ord_4" }, { id: "ord_5" }]);
  });

  it("fails on a table row security would filter for its role, never finishing with the rows it cannot see", async () => {
    const pg = await database();
    // the tables' owner, as on a managed Postgres: neither superuser nor BYPASSRLS, and FORCE binds it too
    await pg.exec(`
      create role owner_role nologin;
      grant usage on schema shop, database to owner_role;
      grant select, insert, update on database.backfill_runs to owner_role;
      alter table shop.orders owner to owner_role;
      alter table shop.orders enable row level security;
      alter table shop.orders force row level security;
      create policy pol_orders_tenant on shop.orders using (current_setting('app.tenant_id', true) = 'acme');
      set role owner_role;
    `);
    // with app.tenant_id unset the policy shows no row: a filtered walk would find nothing and call itself finished
    await expect(
      runBackfill(FillTotalsBackfill, sessionOf(pg), { sleep: noSleep }),
    ).rejects.toMatchObject({
      code: "42501",
    });
    expect(await ledgerOf(pg, "shop.fill_totals")).toEqual({
      last_key: null,
      rows_done: 0,
      batches: 0,
      finished: false,
      last_error: "42501",
    });
    await pg.exec("reset role");
    expect(
      await pg.query("select count(*)::int as n from shop.orders where total is null"),
    ).toMatchObject({
      rows: [{ n: 5 }],
    });
  });

  it("stops before the next batch once its signal aborts", async () => {
    const pg = await database();
    const controller = new AbortController();
    const progress = await runBackfill(FillTotalsBackfill, sessionOf(pg), {
      signal: controller.signal,
      onBatch: () => controller.abort(),
      sleep: noSleep,
    });
    expect(progress).toMatchObject({ rows: 2, batches: 1, finished: false });
  });

  it("binds every value it runs with, never writing a key, cursor or error code into a statement's text", async () => {
    const pg = await database();
    // a key that would end a literal and run its own statement if it were ever written into the SQL text
    const hostile = "ord_0'); drop table shop.orders; --";
    await pg.query("insert into shop.orders values ($1, 7, 1, null)", [hostile]);
    const ran: Ran[] = [];
    const progress = await runBackfill(FillTotalsBackfill, sessionOf(pg, ran), { sleep: noSleep });
    expect(progress).toMatchObject({ rows: 6, cursor: "ord_5", finished: true });
    expect(
      (await pg.query("select id, total::int as total from shop.orders where id = $1", [hostile]))
        .rows,
    ).toEqual([{ id: hostile, total: 8 }]);
    for (const { sql } of ran) {
      expect(sql).not.toContain("drop table");
      expect(sql).not.toContain("ord_");
      expect(sql).not.toContain("fill_totals");
    }
    // the values travelled as parameters: the ledger key, the first batch's keys and the cursor the next batch reads
    const values = ran.flatMap(({ params }) => params.flat());
    expect(values).toContain("shop.fill_totals");
    expect(values).toContain(hostile);
    expect(ran.filter(({ sql }) => sql.endsWith("for update"))).toHaveLength(4);
    // a failed batch's code is a bound value too
    const failing: Ran[] = [];
    await pg.exec("update shop.orders set total = null, tax = -1 where id = 'ord_1'");
    class CheckedBackfill extends Backfill({
      key: "shop.checked_bound",
      table: "shop.orders",
      pending: "total is null",
      set: "total = (subtotal / greatest(tax, 0))::bigint",
    }) {}
    await expect(runBackfill(CheckedBackfill, sessionOf(pg, failing))).rejects.toThrow(
      /division by zero/,
    );
    expect(failing.at(-1)).toEqual({
      sql: 'update "database"."backfill_runs" set last_error = ?, updated_at = now() where key = ?',
      params: ["22012", "shop.checked_bound"],
    });
  });

  it("refuses a class of another kind, and a backfill with neither set nor apply", async () => {
    const pg = await database();
    class NotBackfill {}
    await expect(
      runBackfill(NotBackfill as unknown as BackfillClass, sessionOf(pg)),
    ).rejects.toThrow(/does not extend Backfill/);
    class EmptyBackfill extends Backfill({
      key: "shop.empty",
      table: "shop.orders",
      pending: "total is null",
    }) {}
    await expect(runBackfill(EmptyBackfill, sessionOf(pg))).rejects.toThrow(
      /declares no set and no apply/,
    );
    expect(await ledgerOf(pg, "shop.empty")).toMatchObject({
      last_error: "TypeError",
      rows_done: 0,
    });
  });
});
