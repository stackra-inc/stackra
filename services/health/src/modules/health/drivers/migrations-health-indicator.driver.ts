/**
 * Stackra file contract:
 * Purpose: `MigrationsHealthIndicatorDriver`, this service's `migrations` readiness check: `up` when the migration
 *          ledger (`schema_migrations`, golang-migrate's shape, which the migration runner writes before the service
 *          starts) holds one clean version and every table this build's models need exists.
 * Boundary: `Driver(HealthIndicator)`, so gen binds it as a contribution (`MULTI_BOUND_PORTS`) and the `/readyz` gen
 *           writes runs it beside the packages' indicators (`readinessOf`: timeout, cache, bare body). It reads the
 *           ledger and the catalogue through the `Database` port only and writes nothing. `down` when the ledger is
 *           missing, empty or dirty (a migration that crashed mid-file), or when a model's table is absent (the build
 *           is newer than the database). An embeddable or virtual entity has no table of its own and is not looked
 *           up, as MikroORM's schema generator skips both. A failure reports the error's name, never its message, and
 *           never throws; the detail never reaches the probe's body. The whole check is bounded by
 *           `MIGRATIONS_PROBE_TIMEOUT` (STA-3956): past it the check is `down` (TimeoutError) and the reads are no
 *           longer waited for.
 * Runtime: node
 * Governing contract: ADR 0159 (the compiled migration stream, `schema_migrations`); ADR 0238 (one logical database per
 *                     service); ADR 0091 (amendment of 2026-12-07: a service's own readiness checks); ADR 0457
 *                     (multi-binding); registry gap R-27; STA-2877.
 */
import { Driver } from "@stackra/container";
import { Duration, HealthIndicator, HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import type { Database } from "@stackra/database";

import { MIGRATIONS_PROBE_TIMEOUT } from "#modules/health/constants/migrations-probe-timeout.constant";

/** A row of golang-migrate's ledger. */
interface LedgerRow {
  readonly version: number | string;
  readonly dirty: boolean;
}

/** One identifier, quoted. */
function quote(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

/** `"schema"."table"`, each part quoted, for a catalogue lookup. */
function qualified(schema: string | undefined, table: string): string {
  return `${quote(schema ?? "public")}.${quote(table)}`;
}

/** Whether the database is migrated to the schema this build expects. */
export class MigrationsHealthIndicatorDriver extends Driver(HealthIndicator) {
  /** The check's name, which a `NotReadyError` reports when it is down (never in `/readyz`'s body). */
  override readonly name = "migrations";

  private readonly database: Database;

  /**
   * @param database - the bound `Database`.
   */
  constructor(database: Database) {
    super();
    this.database = database;
  }

  /**
   * Reads the ledger, then looks for each model's table, within `MIGRATIONS_PROBE_TIMEOUT` (STA-3956): a database that
   * hangs makes the check `down` in time instead of holding `/readyz` open.
   */
  override async check(): Promise<HealthReport> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<HealthReport>((resolve) => {
      timer = setTimeout(
        () =>
          resolve({
            status: HealthStatus.Down,
            detail: "the migration state could not be read (TimeoutError)",
          }),
        Duration.toMilliseconds(MIGRATIONS_PROBE_TIMEOUT),
      );
    });
    try {
      return await Promise.race([this.probe(), late]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** The ledger and catalogue reads themselves; never throws. */
  private async probe(): Promise<HealthReport> {
    const started = Date.now();
    try {
      const em = this.database.em();
      // raw-sql: the ledger is the migration runner's own table (golang-migrate's shape), which no model maps
      const ledger = (await em.execute(
        "select version, dirty from schema_migrations",
      )) as LedgerRow[];
      const [row] = ledger;
      if (row === undefined || ledger.length !== 1)
        return {
          status: HealthStatus.Down,
          detail: "the migration ledger holds no single version",
        };
      if (row.dirty)
        return { status: HealthStatus.Down, detail: `version ${row.version} is dirty` };
      const missing: string[] = [];
      for (const [, meta] of em.getMetadata().getAll()) {
        // MikroORM names a table for every discovered entity, an embeddable (`MoneySchema`) and a virtual one
        // included, but its schema generator makes none for either; looking them up would report a table that no
        // migration ever creates, and keep `/readyz` at 503 for any service with a money field.
        if (meta.embeddable === true || meta.virtual === true) continue;
        const table = meta.tableName;
        if (!table) continue;
        const name = qualified(meta.schema, table);
        // raw-sql: a catalogue lookup of one table by its quoted name, which no model query expresses
        const [found] = (await em.execute("select to_regclass(?) is not null as present", [
          name,
        ])) as { present: boolean }[];
        if (found?.present !== true) missing.push(name);
      }
      if (missing.length > 0)
        return {
          status: HealthStatus.Down,
          detail: `${missing.length} tables are not migrated: ${missing.join(", ")}`,
        };
      return { status: HealthStatus.Up, latency: Duration.seconds((Date.now() - started) / 1000) };
    } catch (error) {
      return {
        status: HealthStatus.Down,
        detail: `the migration state could not be read (${(error as Error).name})`,
      };
    }
  }
}
