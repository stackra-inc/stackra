/**
 * Stackra file contract:
 * Purpose: `DatabaseOptions`, what `PostgresDatabaseDriver.connect` takes: the connection string, the read replicas'
 *          connection strings, the session timeouts, the pool of this instance, the entities, and the ORM subscribers other packages contribute (the outbox, the audit
 *          trail, the scope column filler), the query observers told about every statement (stackra-282), and the TLS
 *          setting and running environment that decide how the connection verifies the server (STA-3977 F8).
 * Boundary: a type only. Whether a service has replicas is deployment data (runway's `readReplica`), handed over by the
 *           runtime; no read goes to one unless it asks (`Database.onReplica`). Every connection string is a secret the runtime hands over (the generated Encore app, runway,
 *           or a test container); it is never logged and never read from a file here.
 * Runtime: node
 * Governing contract: ADR 0014 (decision 5: the connection the runtime provides); ADR 0238; ADR 0173 (secrets);
 *                     ADR 0057 (decision 6: read replica); ADR 0473 (decision 2: the pool); STA-3977 (F8).
 */
import type { EntitySchema, EventSubscriber } from "@mikro-orm/core";
import type { StackraEnvironment } from "@stackra/config";
import type { Duration } from "@stackra/contracts";

import type { QueryObserver } from "#contracts/ports/query-observer.port";
import type { DatabasePool } from "#core/types/database-pool.type";
import type { DatabaseTls } from "#core/types/database-tls.type";
import type { SessionTimeouts } from "#core/types/session-timeouts.type";

/** The connection options. */
export interface DatabaseOptions {
  /** The Postgres connection string of the service's own logical database. */
  readonly url: string;

  /** The connection strings of the read replicas of that database; none when absent, and every read is primary. */
  readonly replicas?: readonly string[];

  /**
   * How long one reading of a replica's lag is reused by the lag guard (`Database.onReplica` with a freshness), from
   * `DatabaseConfig.replicaReads.probeEvery`; one second when absent.
   */
  readonly replicaProbe?: Duration;

  /**
   * The timeouts every session (primary and replicas) starts with, from `DatabaseConfig.timeouts`; Postgres's own
   * defaults (none) when absent.
   */
  readonly timeouts?: SessionTimeouts;

  /**
   * The pool of this instance, used for the primary and each replica; the `pg` defaults for what is left out. Its
   * `max` is the instance's share of the service's runway `poolBudget` (ADR 0473).
   */
  readonly pool?: Partial<DatabasePool>;

  /** The entity schemas; the registered ones (`registerEntities`) when absent. */
  readonly entities?: readonly EntitySchema[];

  /** ORM subscribers, such as the outbox writer that takes each flushed model's recorded events. */
  readonly subscribers?: readonly EventSubscriber[];

  /**
   * Told about every statement this database runs, with its normalised shape and duration (no values); none when
   * absent. Statements are counted for `QueryBudget` either way.
   */
  readonly observers?: readonly QueryObserver[];

  /**
   * The cluster CA the connection verifies the server against, from `DatabaseConfig.tls`; the process's trust store
   * when absent (STA-3977 F8).
   */
  readonly tls?: DatabaseTls;

  /**
   * The running environment, from `DatabaseConfig.environment`. A deployed one connects the primary and each replica
   * with `sslmode=verify-full` and refuses a connection string that turns the server check off (`databaseTlsUrl`);
   * absent, as on a developer machine, the strings are kept as given.
   */
  readonly environment?: StackraEnvironment;

  /** Log every query (development only). */
  readonly debug?: boolean;
}
