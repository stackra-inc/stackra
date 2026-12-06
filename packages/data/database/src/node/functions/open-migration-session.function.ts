/**
 * Stackra file contract:
 * Purpose: `openMigrationSession(cwd, run)`, the connection `migrate` and `rollback` share: one Postgres session holding
 *          the runner's advisory lock, with the lock and statement timeouts set, the `schema_migrations(version, dirty)`
 *          table, the `schema_migrations_history` ledger (with its `release_id` column) and the
 *          `schema_migrations_releases` table (each release whose run finished) ensured, and the member's compiled files
 *          read; closed (and the lock released) when `run` ends.
 * Boundary: the only runner file that connects. The connection string is `directDatabaseUrl()` (`DATABASE_DIRECT_URL`,
 *           past the pooling proxy, else `DATABASE_URL`), never an argument (ADR 0473 decision 3), and it must be a direct
 *           connection (`assertDirectConnection` against `database.hyperdrive.pooledHosts`, ADR 0542 decision 3): a
 *           Hyperdrive or transaction-pool URL is refused before anything connects. One pooled connection, so the session settings and the
 *           session-level advisory lock hold; a second runner (another pod or job) waits on the lock instead of
 *           applying the same files. `schema_migrations` keeps golang-migrate's shape (Encore's runner reads it); the
 *           checksum and `applied_at` live in the separate history table, so that shape never changes. The session's
 *           `query` binds its values to `?` placeholders through MikroORM's `execute(sql, params)`.
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3 and the 2026-10-24 note: timeouts per session, `schema_migrations`); ADR
 *                     0473 (decision 3: the direct URL); ADR 0160 (runtime SQL is parameterised); ADR 0542
 *                     (decision 3: migrations never run through a pool).
 */
import { join } from "node:path";

import { MikroORM } from "@mikro-orm/postgresql";

import { DATABASE_CONFIG_SCHEMA } from "#core/constants/database-config-schema.constant";
import { assertDirectConnection } from "#core/functions/assert-direct-connection.function";
import { directDatabaseUrl } from "#node/functions/direct-database-url.function";
import { readMigrationFiles } from "#node/functions/read-migration-files.function";
import type { MigrationSession } from "#node/types/migration-session.type";

/** The folder under the member root that gen writes the ordered SQL to. shortcut: gen's final path is STA-339. */
const MIGRATIONS_FOLDER = join(".stackra", "migrations");

/** The advisory lock key every migration runner of a database takes; fixed, so all runners contend for one lock. */
const MIGRATION_LOCK_KEY = 4_191_640_377;

/**
 * Opens a session for `run`.
 *
 * @param pooledHosts - the host suffixes of pooled connections to refuse (`database.hyperdrive.pooledHosts`); the
 *                      shipped default when the caller has no config at hand.
 * @throws Error when neither `DATABASE_DIRECT_URL` nor `DATABASE_URL` is set or the compiled files are missing.
 * @throws RangeError when the URL reaches Postgres through Hyperdrive or a transaction pool.
 * @example
 * await openMigrationSession(".", async ({ files }) => files.length);
 */
export async function openMigrationSession<T>(
  cwd: string,
  run: (session: MigrationSession) => Promise<T>,
  pooledHosts?: readonly string[],
): Promise<T> {
  const url = directDatabaseUrl();
  // the session-level advisory lock and session SETs below need one real session (ADR 0542 decision 3)
  assertDirectConnection(
    url,
    pooledHosts ?? DATABASE_CONFIG_SCHEMA.shape.hyperdrive.parse(undefined).pooledHosts,
  );
  const files = readMigrationFiles(join(cwd, MIGRATIONS_FOLDER));
  const orm = await MikroORM.init({
    clientUrl: url,
    entities: [],
    discovery: { warnWhenNoEntities: false },
    pool: { min: 1, max: 1 },
    allowGlobalContext: true,
  });
  try {
    const connection = orm.em.getConnection();
    // raw-sql: one runner at a time; the lock key is the runner's own constant, outside any module schema
    await connection.execute(`select pg_advisory_lock(${MIGRATION_LOCK_KEY})`);
    // raw-sql: the session's lock timeout, so a step waiting on a busy table fails instead of queueing writes
    await connection.execute("set lock_timeout = '5s'");
    // raw-sql: the session's statement timeout, which a step's `-- stackra:timeout=` header overrides
    await connection.execute("set statement_timeout = '5min'");
    // raw-sql: the runner's version row (golang-migrate's shape), outside any module schema
    await connection.execute(
      "create table if not exists schema_migrations (version bigint not null primary key, dirty boolean not null)",
    );
    // raw-sql: the runner's ledger of applied files and their checksums, outside any module schema
    await connection.execute(
      "create table if not exists schema_migrations_history (version bigint not null primary key, name text not null, checksum text not null, applied_at timestamptz not null default now())",
    );
    // raw-sql: the release each step was applied under (null before the runner recorded it), which a release gate
    // compares
    await connection.execute(
      "alter table schema_migrations_history add column if not exists release_id text",
    );
    // raw-sql: each release whose `stackra db migrate` run finished, and the last file version it held, which a release
    // gate reads so a release whose run failed (its code never live) does not count as serving
    await connection.execute(
      "create table if not exists schema_migrations_releases (release_id text not null primary key, through_version bigint not null, finished_at timestamptz not null default now())",
    );
    return await run({
      files,
      execute: async (sql, wrap) => {
        await orm.schema.execute(sql, { wrap });
      },
      // the values travel as parameters MikroORM binds to the `?` placeholders, never in the text (ADR 0160)
      query: (sql, params = []) => connection.execute<Record<string, unknown>[]>(sql, [...params]),
      state: async () => {
        const rows = await connection.execute<{ version: string; dirty: boolean }[]>(
          "select version, dirty from schema_migrations limit 1",
        );
        return { version: Number(rows[0]?.version ?? 0), dirty: rows[0]?.dirty ?? false };
      },
      history: async () => {
        const rows = await connection.execute<
          { version: string; name: string; checksum: string }[]
        >("select version, name, checksum from schema_migrations_history order by version");
        return rows.map((row) => ({
          version: Number(row.version),
          name: row.name,
          checksum: row.checksum,
        }));
      },
    });
  } finally {
    // closing the session releases the advisory lock with it
    await orm.close(true);
  }
}
