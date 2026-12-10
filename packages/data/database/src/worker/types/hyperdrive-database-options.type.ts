/**
 * Stackra file contract:
 * Purpose: `HyperdriveDatabaseOptions`, what `HyperdriveDatabaseDriver.connect` takes once per isolate: the Hyperdrive
 *          binding name, the per-transaction timeouts, the connections one invocation may open and how deep a chain
 *          of them nests, the entities and subscribers, an optional prebuilt metadata cache, MikroORM's pre-compiled
 *          entity functions, the query observers and debug, and whether the database serves one session only.
 * Boundary: a type only. No pool across invocations: Hyperdrive pools, and a Worker may not reuse a socket another
 *           invocation opened, so each invocation opens its own connections (at most `connections`) and closes them.
 *           No replicas yet. Timeouts are applied with a local `set_config` when each top-level transaction starts,
 *           never as session startup options, because Hyperdrive keeps no session state (ADR 0542 decision 3).
 *           `metadata` is MikroORM's generated metadata cache (`GeneratedCacheAdapter` data); without it the driver
 *           discovers the registered `EntitySchema`s in memory, which needs no file access either (ADR 0097 decision
 *           5.4: gen emits `EntitySchema`, no runtime scan). `compiledFunctions` is MikroORM's own option of that name:
 *           the entity functions `compileOrmFunctions` (`@stackra/database/node`) generated ahead of time, because a
 *           Worker may not generate code (`new Function`) at runtime. `singleSession` is for the local `stackra dev` run
 *           on PGlite only (the generated boot sets it from `workerDevRun`, STA-3793); a deployed Worker never sets it.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0327; ADR 0473 (decision 2: the connection gate); STA-3793.
 */
import type { CompiledFunctions, EntitySchema, EventSubscriber } from "@mikro-orm/core";
import type { Duration, Logger } from "@stackra/contracts";

import type { QueryObserver } from "#contracts/ports/query-observer.port";
import type { SessionTimeouts } from "#core/types/session-timeouts.type";

/** How the Hyperdrive database connects. */
export interface HyperdriveDatabaseOptions {
  /** The Hyperdrive binding name (`database.hyperdrive.binding`). */
  readonly binding: string;

  /** The statement, lock and idle-in-transaction timeouts, set per transaction. */
  readonly timeouts?: SessionTimeouts;

  /**
   * The most connections one invocation opens through Hyperdrive at once (`database.hyperdrive.connections`, default
   * 4): Workers allow six open connections per invocation, fetch subrequests included.
   */
  readonly connections?: number;

  /**
   * The deepest chain of connections one unit of work holds at once (a call's transaction and the `requiresNew` store
   * it opens is two; `database.pool.nesting`, default 4), capped at `connections`.
   */
  readonly nesting?: number;

  /** How long a transaction waits for a free connection of its invocation (`database.pool.acquireTimeout`, 30 s). */
  readonly acquireTimeout?: Duration;

  /** The entities; absent takes the registered ones. */
  readonly entities?: readonly EntitySchema[];

  /** The ORM event subscribers. */
  readonly subscribers?: readonly EventSubscriber[];

  /** MikroORM's generated metadata cache (`GeneratedCacheAdapter` data), keyed by entity; absent discovers in memory. */
  readonly metadata?: Readonly<Record<string, unknown>>;

  /**
   * MikroORM's pre-compiled entity functions for these same entities: the default export of the module
   * `compileOrmFunctions` writes. Required on Workers whenever there is an entity, since a Worker may not generate code
   * at runtime; absent, MikroORM generates them with `new Function`, which only a runtime that allows it can run.
   */
  readonly compiledFunctions?: CompiledFunctions;

  /** The query observers (slow query, N+1). */
  readonly observers?: readonly QueryObserver[];

  /** Logs every statement (never its bound values), as `database.query` through `logger`. */
  readonly debug?: boolean;

  /**
   * Where MikroORM's own output goes (its `debug` statement log and its messages), through the logger's redaction;
   * never the console. The output is dropped when absent (STA-3957).
   */
  readonly logger?: Logger;
  /**
   * The database serves one Postgres session (PGlite through `pglite-server`, the default dev database of a local
   * `stackra dev` run; STA-3793): each invocation opens one connection (`connections` and `nesting` become 1) and a
   * `requiresNew` transaction inside a running one runs as a savepoint of it (`SHARED_SESSIONS`), because a second
   * session would wait on the first one's transaction forever. Never set for a deployed Worker.
   */
  readonly singleSession?: boolean;
}
