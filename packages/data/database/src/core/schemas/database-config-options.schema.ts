/**
 * Stackra file contract:
 * Purpose: `DatabaseConfigOptions`, the shape of `DatabaseConfig`: `driver` selects the `Database` driver (`postgres`
 *          by default; `memory` is the testing driver); `health` tunes `DatabaseHealthIndicatorDriver`, the
 *          `/readyz` probe (how long `select 1` may take, and whether a failure fails readiness); `timeouts` are the
 *          statement, lock and idle-in-transaction timeouts every runtime session starts with; `pool` is the connection
 *          pool of one instance, whose `max` the boot replaces with the instance's share of the runway `poolBudget`;
 *          `readYourWrites` is how long a caller's `reads: "replica"` queries stay on the primary after its write.
 *          `region` is the runway region key (`eu`, `me`) of the deployment the database serves, which the tenancy
 *          `RegionGuardDriver` compares a tenant's placement with. `queries` is the query guard: the slow-statement
 *          threshold, the repeat limit of one statement shape per call and the strict switch (stackra-282).
 *          `replicaReads` is how replica queries read: the lag they tolerate by default, how long a lag reading is
 *          reused, and where queries read by key or by area whatever their code declares (STA-1464). `hyperdrive` holds
 *          the Workers target's `hyperdrive` driver settings (ADR 0542 decision 3). `tls` names the cluster CA a deployed
 *          connection verifies the server against, and `environment` is the running environment, from
 *          `STACKRA_ENVIRONMENT` only: a deployed one connects with `sslmode=verify-full` or fails boot (STA-3977 F8).
 * Boundary: a shape class; it registers this package's own schema (`DATABASE_CONFIG_SCHEMA`) for itself when the
 *           module loads, so `buildConfig(DatabaseConfig)` validates with no generated file. No credential.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); registry gap R-27; gap analysis devx-ops "Health checks" (P0,
 *                     owner D10); ADR 0473 (decision 2: the pool); STA-1504 (the read-your-writes window); ADR
 *                     0172 (decision 3: the tenant region) and ADR 0353 (decision 1: region keys), stackra-310; ADR
 *                     0057 (decision 6: read replica), STA-1464 (replica reads by configuration, the lag guard); ADR 0542
 *                     (decision 3: the Hyperdrive driver).
 */
import "#core/types/database-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import { DATABASE_CONFIG_SCHEMA } from "#core/constants/database-config-schema.constant";
import type { Database } from "#core/ports/database.port";
import type { DatabasePool } from "#core/types/database-pool.type";
import type { DatabaseTls } from "#core/types/database-tls.type";
import type { QueryGuard } from "#core/types/query-guard.type";
import type { ReplicaReadsSettings } from "#core/types/replica-reads-settings.type";
import type { SessionTimeouts } from "#core/types/session-timeouts.type";

/**
 * The database settings.
 *
 * @example
 * export class DatabaseConfig extends BaseDatabaseConfig {
 *   override health = { timeout: Duration.seconds(1), critical: true, rowSecurity: true };
 * }
 */
export class DatabaseConfigOptions extends Schema {
  /** How `DatabaseHealthIndicatorDriver` probes the database for `/readyz`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.health)
  health: {
    /** How long the probe may take. */
    timeout: Duration;
    /** Whether a failed probe fails readiness; `false` reports `degraded` instead. */
    critical: boolean;
    /**
     * Whether readiness also fails when the connected role can bypass row-level security, own a table with it, act
     * as `stackra_system_access` or create roles or databases. Runway turns it on once the service connects as its
     * own runtime role.
     */
    rowSecurity: boolean;
  } = { timeout: Duration.seconds(2), critical: true, rowSecurity: false };

  /** The timeouts every runtime session starts with; the boot hands them to `connect` as `DatabaseOptions.timeouts`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.timeouts)
  timeouts: SessionTimeouts = {
    statement: Duration.seconds(30),
    lock: Duration.seconds(10),
    idleInTransaction: Duration.seconds(60),
  };

  /**
   * The connection pool of one instance; the boot sets `max` from `DATABASE_POOL_MAX` (the instance's share of the
   * runway `poolBudget`, ADR 0473) when the deploy hands it over.
   */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.pool)
  pool: DatabasePool = { max: 10, min: 0, idleTimeout: Duration.seconds(10) };

  /**
   * How long a caller's `reads: "replica"` queries read the primary after its own action committed, so it never reads a
   * replica behind its write; set it above the replicas' usual lag (`DatabaseReplicaReadsDriver`).
   */
  // reason: a duration in either form, stored canonical; the shipped config schema holds its rule
  @Field(DATABASE_CONFIG_SCHEMA.shape.readYourWrites)
  readYourWrites: Duration = Duration.seconds(5);

  /**
   * How statements are watched: from `slow` a statement is logged as slow, one shape run more than `repeats` times in
   * one call is reported as an N+1 loop, and `strict` (tests, development) fails such a call instead of warning.
   */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.queries)
  queries: QueryGuard = { slow: Duration.seconds(0.5), repeats: 10, strict: false };

  /**
   * How replica queries read (`DatabaseReplicaReadsDriver`): a replica further behind than `maxLag` (a query's own
   * `maxLag` when it declares one) is skipped for the primary, one lag reading of a replica is reused for `probeEvery`,
   * and `queries` (by key) and `areas` (by API area) move a query to the replica or back to the primary whatever its
   * `reads` says.
   */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.replicaReads)
  replicaReads: ReplicaReadsSettings = {
    maxLag: Duration.seconds(5),
    probeEvery: Duration.seconds(1),
    queries: {},
    areas: {},
  };

  /**
   * The `hyperdrive` driver on the Workers target (ADR 0542 decision 3): the Hyperdrive binding name, the most
   * connections one invocation opens through it (a call's transaction and the `requiresNew` stores it opens each hold
   * one; Workers allow six open connections per invocation, fetches included), and the host suffixes of pooled
   * connection strings that migrations and seeds refuse (`assertDirectConnection`).
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.hyperdrive)
  hyperdrive: { binding: string; connections: number; pooledHosts: string[] } = {
    binding: "HYPERDRIVE",
    connections: 4,
    pooledHosts: [".hyperdrive.local"],
  };

  /**
   * How a deployed connection verifies the server (STA-3977 F8): `rootCert`, the absolute path of the cluster CA's PEM
   * file, added as `sslrootcert`; empty keeps the process's trust store.
   */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(DATABASE_CONFIG_SCHEMA.shape.tls)
  tls: DatabaseTls = { rootCert: "" };

  /**
   * Which `Database` driver runs: `postgres` (the connected MikroORM database, the default), `memory`, the testing
   * driver, which tests pick with `useDrivers` and no deployment selects, or `hyperdrive` on the Workers target.
   */
  driver: DriverName<Database> = "postgres";

  /**
   * The runway region key of this deployment (`eu`, `me`); runway's `config.database` layer sets it per stack. Empty
   * on a deployment that names no region, where a bound region guard fails closed.
   */
  region = "";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value, the
   * values layer refuses it: STA-2844). A deployed one (`preview`, `staging`, `production`) connects with
   * `sslmode=verify-full` and refuses a connection string that turns the server check off (`databaseTlsUrl`).
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[DatabaseConfigOptions, DATABASE_CONFIG_SCHEMA]]);
