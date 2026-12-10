/**
 * Stackra file contract:
 * Purpose: `DatabaseHealthIndicatorDriver`, this package's driver of the contracts `HealthIndicator` port (`database`): it runs `select 1` on the connection. The probe is
 *          bounded by `DatabaseConfig.health.timeout`; a probe that fails or runs past it is `down`, or `degraded` when
 *          `health.critical` is off, so `/readyz` fails a deploy whose the database does not answer. With
 *          `health.rowSecurity` it also reads the connected role, and is `down` (whatever `critical` says) when that
 *          role can bypass row-level security, own a table with it, act as the system-access role or create roles or
 *          databases: the checks of the runtime role in RUNWAY's runtime-role design (tenancy gap J). Last, it reads
 *          the server's capacity (STA-3956) and is `degraded`, still serving, when more than
 *          `health.maxConnectionShare` of `max_connections` is in use or a read replica lags more than
 *          `health.maxReplicaLag`.
 * Boundary: `Driver(HealthIndicator)`, so `/readyz` finds it among the bound `HealthIndicator`s. It probes through
 *           the `Database` port only; the query reads no table. A failure reports the error's name, never its message, and never throws.
 *           It also runs on the Workers target (`runtimes: ["node", "worker"]`, ADR 0542 decision 5): it imports no
 *           Node-only module (no `node:fs`, no TCP client) and reaches Postgres only through the `Database` port, which
 *           the Workers target binds to the `hyperdrive` driver.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 16 and 17), ADR 0184, registry gap R-27; gap analysis devx-ops "Health
 *                     checks" (P0, owner D10); ADR 0347 and the tenancy constitution (FORCE ROW LEVEL SECURITY).
 */
import { Driver } from "@stackra/container";
import { Duration, HealthIndicator, HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";

import type { DatabaseConfig } from "#config/database.config";
import { HEALTH_CAPACITY_DEFAULTS } from "#core/constants/health-capacity-defaults.constant";
import { SYSTEM_ACCESS_ROLE } from "#core/constants/system-access-role.constant";
import type { Database } from "#core/ports/database.port";

/**
 * What the connected role could do around row-level security (the runtime role of ADR 0239 gap J, which holds none of
 * it): be, or become (`pg_has_role` MEMBER), a superuser or a BYPASSRLS role; become the owner of a table with row
 * security, which can turn FORCE off; become `SYSTEM_ACCESS_ROLE`, which reads tenant rows before a tenant is known; or
 * create roles or databases.
 */
const ROLE_PROBE = `select
  exists (select 1 from pg_roles r where (r.rolsuper or r.rolbypassrls) and pg_has_role(current_user, r.oid, 'MEMBER')) as "bypass",
  (select count(*)::int from pg_class c where c.relrowsecurity and pg_has_role(current_user, c.relowner, 'MEMBER')) as "owned",
  exists (select 1 from pg_roles r where r.rolname = '${SYSTEM_ACCESS_ROLE}' and pg_has_role(current_user, r.oid, 'MEMBER')) as "system",
  (select r.rolcreaterole or r.rolcreatedb from pg_roles r where r.rolname = current_user) as "creates"`;

/**
 * How full and how far behind the database is (STA-3956): the share of the server's `max_connections` in use, and, on
 * a read replica (`pg_is_in_recovery()`), the seconds since the last replayed transaction; 0 on a primary. Both read
 * the statistics views only, which every role may read.
 */
const CAPACITY_PROBE = `select
  (select count(*) from pg_stat_activity)::float8 / current_setting('max_connections')::float8 as "share",
  (case when pg_is_in_recovery()
    then coalesce(extract(epoch from now() - pg_last_xact_replay_timestamp()), 0)
    else 0 end)::float8 as "lag"`;

/** Whether the database answers a cheap probe in time. */
export class DatabaseHealthIndicatorDriver extends Driver(HealthIndicator, {
  runtimes: ["node", "worker"],
}) {
  /** The dependency this indicator reports on. */
  override readonly name = "database";

  private readonly database: Database;

  private readonly health: DatabaseConfig["health"];

  /**
   * @param database - the bound `Database`.
   * @param config - `health` holds the timeout and whether a failure is critical.
   */
  constructor(database: Database, config: DatabaseConfig) {
    super();
    this.database = database;
    this.health = config.health;
  }

  /** Runs `select 1`, then, with `health.rowSecurity`, the role probe. */
  override async check(): Promise<HealthReport> {
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(Object.assign(new Error("database probe timed out"), { name: "TimeoutError" })),
        Duration.toMilliseconds(this.health.timeout),
      );
    });
    try {
      await Promise.race([this.database.em().execute("select 1"), late]);
      if (this.health.rowSecurity) {
        const [role] = (await Promise.race([this.database.em().execute(ROLE_PROBE), late])) as {
          bypass: boolean;
          owned: number;
          system: boolean;
          creates: boolean;
        }[];
        const gap =
          role === undefined
            ? "its role could not be read"
            : role.bypass
              ? "its role can bypass row-level security (a superuser or BYPASSRLS)"
              : role.owned > 0
                ? `its role owns ${role.owned} tables with row-level security`
                : role.system
                  ? `its role may act as ${SYSTEM_ACCESS_ROLE}`
                  : role.creates
                    ? "its role can create roles or databases"
                    : undefined;
        if (gap !== undefined)
          return { status: HealthStatus.Down, detail: `the database is open: ${gap}` };
      }
      const latency = Duration.seconds((Date.now() - started) / 1000);
      // raw-sql: a read of the server's statistics views, which no model maps
      const [capacity] = (await Promise.race([
        this.database.em().execute(CAPACITY_PROBE),
        late,
      ])) as {
        share?: unknown;
        lag?: unknown;
      }[];
      const full = this.capacityGap(capacity);
      return full === undefined
        ? { status: HealthStatus.Up, latency }
        : { status: HealthStatus.Degraded, detail: full, latency };
    } catch (error) {
      return {
        status: this.health.critical ? HealthStatus.Down : HealthStatus.Degraded,
        detail: `the database did not answer (${(error as Error).name})`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Why the database is degraded though it answers: too many of its connections in use, or a replica too far behind;
   * `undefined` when neither, or when the statistics could not be read (a driver that answers no row).
   */
  private capacityGap(
    capacity: { share?: unknown; lag?: unknown } | undefined,
  ): string | undefined {
    const share = Number(capacity?.share);
    const maxShare = this.health.maxConnectionShare ?? HEALTH_CAPACITY_DEFAULTS.maxConnectionShare;
    if (Number.isFinite(share) && share > maxShare)
      return `${Math.round(share * 100)}% of the database's connections are in use (limit ${Math.round(maxShare * 100)}%)`;
    const lag = Number(capacity?.lag);
    const maxLag =
      Duration.toMilliseconds(this.health.maxReplicaLag ?? HEALTH_CAPACITY_DEFAULTS.maxReplicaLag) /
      1000;
    if (Number.isFinite(lag) && lag > maxLag)
      return `the replica is ${Math.round(lag)} seconds behind (limit ${maxLag})`;
    return undefined;
  }
}
