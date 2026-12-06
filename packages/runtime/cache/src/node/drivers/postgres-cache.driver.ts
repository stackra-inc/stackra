/**
 * Stackra file contract:
 * Purpose: the Postgres driver of the `Cache` port (`driver: "postgres"`), for on-prem and air-gapped services with no
 *          Valkey: entries in the unlogged table `<postgres.schema>.entries`, tag members in `set_members`, shared by
 *          every instance of the member through the service's own database, with tags, stale-while-revalidate and,
 *          through `CacheLock`, one load across instances.
 * Boundary: statements go through the `CacheSql` port, which @stackra/database binds; each runs on its own, outside the
 *           caller's transaction, with every value bound and the schema name quoted by `quoteIdentifier` (ADR 0160).
 *           Each entry is JSON with its expiry on the `Clock`; the row's `expires_at` (the end of its stale window) only
 *           lets a sweep reclaim it: each entry write sweeps up to `postgres.sweep` dead entries, and each tag add as
 *           many dead members. `forget` lists the covered keys with a prefix `like` on the "C"-collated primary key,
 *           so it reads the index, never the whole table. The tables are unlogged: a crash empties them and a read
 *           replica does not see them, which a cache allows. `add` is one upsert that replaces only a row past its
 *           `expires_at` and answers by `returning`, atomic under the row lock. Single-flight is per process. A failed
 *           statement rejects the call.
 * Runtime: node
 * Governing contract: ADR 0150 (decisions 1, 2 and 4); ADR 0076 (on-prem); ADR 0160 (raw SQL is parameterised);
 *                     ADR 0305 (rule 32); STA-1438.
 */
import type { Clock } from "@stackra/contracts";
import { Duration } from "@stackra/contracts";

import type { CacheConfig } from "#config/cache.config";
import type { Cache } from "#contracts/ports/cache.port";
import type { CacheLock } from "#contracts/ports/cache-lock.port";
import type { CacheMetrics } from "#contracts/ports/cache-metrics.port";
import type { CacheNamespace } from "#contracts/ports/cache-namespace.port";
import type { CacheSql } from "#contracts/ports/cache-sql.port";
import { StoredCacheDriver } from "#core/drivers/stored-cache.driver";
import { textEntryStore } from "#core/functions/text-entry-store.function";

/** The entries table, quoted: a fixed name of this driver, never a value (see `postgresCacheTables`). */
const ENTRIES = '"entries"';

/** The tag members table, quoted: a fixed name of this driver, never a value (see `postgresCacheTables`). */
const MEMBERS = '"set_members"';

/** A snake_case Postgres identifier: lowercase letters, digits and underscores, not starting with a digit. */
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

/** The longest identifier Postgres keeps whole. */
const MAX_IDENTIFIER_LENGTH = 63;

/**
 * `name` checked as a snake_case Postgres identifier, then double-quoted: the one way a configured name (the
 * `postgres.schema`) enters the SQL text. It refuses rather than escapes, like `quoteIdentifier` of @stackra/database,
 * which this package cannot import (that package depends on this one). Every statement calls it where it interpolates
 * a name, so `stackra.sql-interpolated-string` sees the quoting at the sink (ADR 0160).
 *
 * @throws TypeError when `name` is not a snake_case identifier of at most 63 characters.
 * @example
 * quoteIdentifier("cache"); // "\"cache\""
 */
function quoteIdentifier(name: string): string {
  if (!IDENTIFIER.test(name) || name.length > MAX_IDENTIFIER_LENGTH)
    throw new TypeError(
      `"${name}" is not a database name: snake_case, at most ${MAX_IDENTIFIER_LENGTH} characters`,
    );
  return `"${name}"`;
}

/** `text` with the `like` wildcards and the escape character escaped, so it matches only itself. */
function literal(text: string): string {
  return text.replaceAll(/[\\%_]/g, "\\$&");
}

/**
 * Keeps values in Postgres.
 *
 * @example
 * // runway.yaml (on-prem): config.cache: { driver: postgres, lock: locks }
 * await cache.remember(CacheKey.of(Product, id), Duration.minutes(10), () => this.load(id));
 */
export class PostgresCacheDriver extends StoredCacheDriver<Cache> {
  /**
   * @param config - the tables' schema and sweep size (`postgres`), the lifetime jitter and the fill wait.
   * @param sql - the connection the statements run on; @stackra/database binds it.
   * @param namespace - the prefix of every key; the shared namespace unless config `cache.namespace` selects another.
   * @param clock - the time source of expiry.
   * @param lock - guards a `remember(..., { lock: true })` fill across instances; config `cache.lock` picks it.
   * @param metrics - where hits, misses, loads and evictions go; config `cache.metrics` picks it.
   */
  constructor(
    config: CacheConfig,
    sql: CacheSql,
    namespace: CacheNamespace,
    clock: Clock,
    lock: CacheLock,
    metrics: CacheMetrics,
  ) {
    // The schema is validated by the config schema and again by quoteIdentifier at each statement; the table names
    // are the module constants ENTRIES and MEMBERS. No statement interpolates anything else.
    const { schema, sweep } = config.postgres;
    /** The instant `ttl` from now on the clock. */
    const until = (ttl: Duration): Date =>
      new Date(clock.now().getTime() + Math.ceil(Duration.toMilliseconds(ttl)));
    /** Deletes up to `sweep` rows of the table named `table` (unquoted) that are past their instant. */
    const reclaim = async (table: "entries" | "set_members"): Promise<void> => {
      if (sweep === 0) return;
      // raw-sql: a bounded delete of dead rows has no ORM form without a model (ADR 0160)
      await sql.query(
        `delete from ${quoteIdentifier(schema)}.${quoteIdentifier(table)} where ctid in (select ctid ` +
          `from ${quoteIdentifier(schema)}.${quoteIdentifier(table)} where expires_at <= ? ` +
          "order by expires_at limit ?)",
        [clock.now(), sweep],
      );
    };
    super(
      textEntryStore({
        read: async (key) => {
          // raw-sql: a read by primary key of a table no model maps (ADR 0160)
          const [row] = await sql.query(
            `select body from ${quoteIdentifier(schema)}.${ENTRIES} where key = ?`,
            [key],
          );
          return typeof row?.["body"] === "string" ? row["body"] : undefined;
        },
        write: async (key, text, ttl) => {
          // raw-sql: an upsert has no ORM form without a model (ADR 0160)
          await sql.query(
            `insert into ${quoteIdentifier(schema)}.${ENTRIES} (key, body, expires_at) values (?, ?, ?) ` +
              "on conflict (key) do update set body = excluded.body, expires_at = excluded.expires_at",
            [key, text, until(ttl)],
          );
          await reclaim("entries");
        },
        create: async (key, text, ttl) => {
          // raw-sql: a set-if-absent upsert that replaces only a dead row has no ORM form without a model (ADR 0160);
          // the conflicting row is locked, so of two concurrent creates of a key exactly one returns it
          const created = await sql.query(
            `insert into ${quoteIdentifier(schema)}.${ENTRIES} as kept (key, body, expires_at) ` +
              "values (?, ?, ?) " +
              "on conflict (key) do update set body = excluded.body, expires_at = excluded.expires_at " +
              "where kept.expires_at <= ? returning key",
            [key, text, until(ttl), clock.now()],
          );
          await reclaim("entries");
          return created.length === 1;
        },
        delete: async (key) => {
          // raw-sql: a delete by primary key (ADR 0160)
          await sql.query(`delete from ${quoteIdentifier(schema)}.${ENTRIES} where key = ?`, [key]);
        },
        keys: async (prefix) => {
          // raw-sql: a prefix match on the "C"-collated primary key, the wildcards escaped (ADR 0160)
          const rows = await sql.query(
            `select key from ${quoteIdentifier(schema)}.${ENTRIES} where key like ? escape '\\'`,
            [`${literal(prefix)}%`],
          );
          return rows
            .map((row) => row["key"])
            .filter((key): key is string => typeof key === "string");
        },
        add: async (set, member, ttl) => {
          // raw-sql: an upsert keeping the later instant (ADR 0160); the table is aliased `kept`, so the update names
          // the existing row without interpolating the table a second time
          await sql.query(
            `insert into ${quoteIdentifier(schema)}.${MEMBERS} as kept (set_name, member, expires_at) ` +
              "values (?, ?, ?) on conflict (set_name, member) " +
              "do update set expires_at = greatest(kept.expires_at, excluded.expires_at)",
            [set, member, until(ttl)],
          );
          await reclaim("set_members");
        },
        members: async (set) => {
          // raw-sql: the members of one set by the primary key's prefix (ADR 0160)
          const rows = await sql.query(
            `select member from ${quoteIdentifier(schema)}.${MEMBERS} where set_name = ?`,
            [set],
          );
          return rows
            .map((row) => row["member"])
            .filter((member): member is string => typeof member === "string");
        },
        clear: async (set) => {
          // raw-sql: a delete by the primary key's prefix (ADR 0160)
          await sql.query(`delete from ${quoteIdentifier(schema)}.${MEMBERS} where set_name = ?`, [
            set,
          ]);
        },
      }),
      namespace,
      clock,
      { jitter: config.jitter, fill: config.fill, lock, metrics },
    );
  }
}
