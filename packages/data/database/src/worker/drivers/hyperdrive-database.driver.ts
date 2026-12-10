/**
 * Stackra file contract:
 * Purpose: the Hyperdrive driver of the `Database` port (`database.driver: "hyperdrive"`), the only database of the
 *          Workers target (ADR 0542 decision 3): MikroORM with `pg` over the connection string of the Hyperdrive binding
 *          named by `database.hyperdrive.binding`. `connect` builds the isolate's ORM configuration and metadata once
 *          (no socket); `invocation(work)` opens this invocation's connections, runs `work` with them as the running
 *          context, and closes them once the work and every nested `hyperdriveInvocation` (a wrapped `waitUntil` task)
 *          have ended, because Workers forbid reusing an I/O object across invocations.
 * Boundary: the same row-level isolation as `postgres`: `withScope` sets `app.scope_id`, `app.scope_path` and
 *           `app.scope_paths` with a local `set_config` inside the transaction (`runInScope`, shared with
 *           `postgres`), so a pooled connection never carries one tenant's settings into another's transaction, and an
 *           unscoped read sees no row (fail closed). Statement, lock and idle timeouts are set transaction-locally when
 *           each top-level transaction starts (`TransactionTimeoutsSubscriber`), never as session startup options.
 *           No session-level advisory lock, no `LISTEN`, no SQL `PREPARE`: `pg` runs every statement through the
 *           unnamed extended-protocol statement, which transaction pools accept. The bound Hyperdrive configuration
 *           must have query caching disabled (Runway provisions it so): its cache is keyed by query text, which row-level
 *           security's `app.scope_id` is not part of. Migrations never run here: Runway runs
 *           them over a direct connection from CI (`assertDirectConnection`). `Database.current()` answers this driver
 *           for the isolate. The isolate's ORM holds one Kysely client whose driver routes every connection to the
 *           running invocation's own pg pool (`RoutedKyselyDriver` over `HYPERDRIVE_INVOCATION`, an
 *           `AsyncLocalStorage` under `nodejs_compat`), so concurrent invocations in one isolate never share a
 *           connection, and a query outside an invocation is an `Error`, never a shared socket. Each invocation has its
 *           own `ConnectionGate` (`InvocationConnectionGate`), so a `requiresNew` chain always gets its next connection
 *           within `database.hyperdrive.connections`. Built with no ORM (the container's instance), it delegates to
 *           `Database.current()`, as `postgres` does (STA-2868). Statements are counted for the query guard and handed
 *           to the observers through the same `observedLogger` as `postgres` (a core file that imports no Node
 *           built-in but `AsyncLocalStorage`). No read replica yet: `onReplica` runs on the primary. `PostgresDatabaseDriver`
 *           is untouched: the engine target keeps its pool, startup timeouts and replicas. Workers forbid `new
 *           Function`, with which MikroORM builds each entity's hydrators, comparators and key getters: the boot hands
 *           `connect` the `compiledFunctions` that `compileOrmFunctions` generated in Node for the same entities, from
 *           the same `hyperdriveOrmShape`, and a function still generated at boot fails it with what to do about it.
 *           With `singleSession` (the local `stackra dev` run on PGlite only, STA-3793) each invocation opens one
 *           connection and a `requiresNew` inside a running transaction runs as a savepoint of it (`SHARED_SESSIONS`):
 *           PGlite serves one session, and a second connection would wait on the first one's transaction forever.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5); ADR 0014; ADR 0097; ADR 0327 (decisions 3 and 5); ADR 0473 (the
 *                     2026-11-26 note: the gate); STA-2868 (the container instance delegates); `.agents/rules/tenancy.md`;
 *                     STA-3793 (one session in a dev run on PGlite).
 */
import { AsyncLocalStorage } from "node:async_hooks";

import { GeneratedCacheAdapter } from "@mikro-orm/core";
import type { Dictionary } from "@mikro-orm/core";
import { MikroORM, PostgreSqlConnection } from "@mikro-orm/postgresql";
import type { EntityManager, Options } from "@mikro-orm/postgresql";
import type { DetachedStep } from "@stackra/actions/contracts";
import { Driver } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";

import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { CONNECTION_GATES } from "#core/constants/connection-gates.constant";
import { DATABASE_CONFIG_SCHEMA } from "#core/constants/database-config-schema.constant";
import { POOL_GATE_DEFAULTS } from "#core/constants/pool-gate-defaults.constant";
import { REGISTERED_ENTITIES } from "#core/constants/registered-entities.constant";
import { SHARED_SESSIONS } from "#core/constants/shared-sessions.constant";
import { closeConnectedOrm } from "#core/functions/close-connected-orm.function";
import { connectDetachedRuns } from "#core/functions/connect-detached-runs.function";
import { contextEntityManager } from "#core/functions/context-entity-manager.function";
import { deleteFilters } from "#core/functions/delete-filters.function";
import { runDetachedStep } from "#core/functions/run-detached-step.function";
import { runInScope } from "#core/functions/run-in-scope.function";
import { hyperdriveOrmShape } from "#core/functions/hyperdrive-orm-shape.function";
import { runTransaction } from "#core/functions/run-transaction.function";
import { timeoutMilliseconds } from "#core/functions/timeout-milliseconds.function";
import { EntityResultCacheAdapter } from "#core/orm/entity-result-cache.adapter";
import { Database } from "#core/ports/database.port";
import type { TransactionOptions } from "#core/types/transaction-options.type";
import { ConnectionGate } from "#core/values/connection-gate.value";
import { observedLogger } from "#core/functions/observed-logger.function";
import { HYPERDRIVE_INVOCATION } from "#worker/constants/hyperdrive-invocation.constant";
import { readHyperdriveBinding } from "#worker/functions/read-hyperdrive-binding.function";
import { requireHyperdriveInvocation } from "#worker/functions/require-hyperdrive-invocation.function";
import { routedDialect } from "#worker/functions/routed-dialect.function";
import { TransactionTimeoutsSubscriber } from "#worker/orm/transaction-timeouts.subscriber";
import type { HyperdriveDatabaseOptions } from "#worker/types/hyperdrive-database-options.type";
import type { HyperdriveInvocationState } from "#worker/types/hyperdrive-invocation-state.type";
import type { HyperdriveSettings } from "#worker/types/hyperdrive-settings.type";
import { InvocationConnectionGate } from "#worker/values/invocation-connection-gate.value";

/**
 * Postgres through Cloudflare Hyperdrive.
 *
 * @example
 * // the generated Workers boot, once per isolate
 * await HyperdriveDatabaseDriver.connect({ binding: config.hyperdrive.binding, timeouts: config.timeouts });
 * // every invocation, through the entry's scopes
 * await hyperdriveInvocation(() => answer(request));
 */
export class HyperdriveDatabaseDriver extends Driver(Database) {
  /** The MikroORM instance this driver connected; `undefined` in the container's instance, which delegates. */
  private readonly connection: MikroORM | undefined;

  /**
   * How each invocation opens its connections; `undefined` in the container's instance. Set by `connect` right after
   * construction, not taken by the constructor: gen's container wiring injects every constructor parameter by its class,
   * and these settings are plain data (`token_not_a_class`).
   */
  private settings: HyperdriveSettings | undefined;

  /** The step of each detached call running in this database (`runDetached`). */
  private readonly detachedSteps = new AsyncLocalStorage<DetachedStep>();

  /**
   * @param orm - the isolate's MikroORM instance; use `connect` instead, which also sets its invocation settings. The
   *              container passes none, so its instance stands for the database the boot connects.
   */
  constructor(orm?: MikroORM) {
    super();
    this.connection = orm;
  }

  /**
   * Connects the isolate's database (configuration and metadata, no socket) and makes it `Database.current()`.
   *
   * @throws TypeError when the Worker has no Hyperdrive binding by `options.binding`.
   * @throws RangeError when `connections` or `nesting` is not a whole number of at least 1, or a timeout is not a
   *         length.
   * @throws Error when an entity schema is invalid.
   */
  static async connect(options: HyperdriveDatabaseOptions): Promise<HyperdriveDatabaseDriver> {
    // the binding must exist before anything else: a missing one is a wiring error to report at boot
    const { connectionString } = readHyperdriveBinding(options.binding);
    // One session (the local dev run on PGlite, STA-3793): one connection per invocation, nothing nests past it.
    const single = options.singleSession === true;
    const settings: HyperdriveSettings = {
      binding: options.binding,
      connections: single
        ? 1
        : (options.connections ??
          DATABASE_CONFIG_SCHEMA.shape.hyperdrive.parse(undefined).connections),
      nesting: single ? 1 : (options.nesting ?? POOL_GATE_DEFAULTS.nesting),
      waitMs: timeoutMilliseconds(options.acquireTimeout ?? POOL_GATE_DEFAULTS.acquireTimeout),
    };
    // a bad count fails the boot, not the first request: the gate each invocation builds checks the same way
    if (!Number.isInteger(settings.connections) || settings.connections < 1)
      throw new RangeError(
        `database.hyperdrive.connections takes a whole number of at least 1, got ${settings.connections}`,
      );
    if (!Number.isInteger(settings.nesting) || settings.nesting < 1)
      throw new RangeError(
        `a chain nests at least one connection deep, got ${settings.nesting} (database.pool.nesting)`,
      );
    const entities = [...(options.entities ?? REGISTERED_ENTITIES)];
    const subscribers = [
      ...(options.subscribers ?? []),
      ...(options.timeouts === undefined
        ? []
        : [new TransactionTimeoutsSubscriber(options.timeouts)]),
    ];
    const holder: { orm?: MikroORM } = {};
    const dialect = routedDialect(
      () => postgresConnectionOf(holder.orm as MikroORM).createKyselyDialect({}),
      () => requireHyperdriveInvocation().driver,
    );
    // the synchronous constructor: no file-based discovery, no extension autoload, no socket (ADR 0097 decision 5.4)
    const orm = newWorkerOrm({
      // the entities, naming strategy and discovery: what decides each generated function, shared with
      // compileOrmFunctions so its keys and bodies are the ones asked for here
      ...hyperdriveOrmShape(entities),
      // the database name only: each invocation passes the binding's full connection string to its own pool
      clientUrl: withoutCredentials(connectionString),
      // reason: MikroORM types `driverOptions` as a loose dictionary; a ready Kysely dialect is one of its documented forms
      driverOptions: dialect as unknown as Dictionary,
      preferReadReplicas: false,
      // the database exists (Runway migrated it over a direct connection); never probe or create it from a Worker
      ensureDatabase: false,
      filters: deleteFilters(entities),
      subscribers,
      resultCache: { adapter: EntityResultCacheAdapter },
      metadataCache:
        options.metadata === undefined
          ? { enabled: false }
          : { enabled: true, adapter: GeneratedCacheAdapter, options: { data: options.metadata } },
      // Workers forbid `new Function`: MikroORM runs these pre-compiled entity functions instead of generating them
      ...(options.compiledFunctions === undefined
        ? {}
        : { compiledFunctions: options.compiledFunctions }),
      allowGlobalContext: false,
      debug: options.debug ?? false,
      // MikroORM's output goes through the Logger port (redacted), never its console writer (STA-3957).
      loggerFactory: (loggerSettings) =>
        observedLogger(loggerSettings, options.observers ?? [], options.logger),
    });
    holder.orm = orm;
    CONNECTION_GATES.set(
      orm.em.getDriver(),
      new InvocationConnectionGate(() => requireHyperdriveInvocation().gate),
    );
    // a requiresNew inside a running transaction becomes a savepoint of it (runTransaction, CrudService)
    if (single) SHARED_SESSIONS.add(orm.em.getDriver());
    const driver = new HyperdriveDatabaseDriver(orm);
    driver.settings = settings;
    ACTIVE_DATABASE.current = driver;
    connectDetachedRuns();
    return driver;
  }

  /**
   * The MikroORM instance: this driver's own, or the connected database's for the container's instance.
   *
   * @throws Error when this instance delegates and no Hyperdrive database is connected yet.
   */
  get orm(): MikroORM {
    return this.connected().connection as MikroORM;
  }

  /**
   * Runs `work` with this invocation's Hyperdrive connections open, and closes them once nothing uses them. Inside a
   * running invocation it runs `work` in that one's connections and holds them open until `work` ends too, even past
   * the end of the outer work: that is how a `waitUntil` task the entry wraps in `hyperdriveInvocation` keeps its
   * connections after the answer is sent (the wrapper is entered synchronously, while the outer work still runs, so
   * the count never reaches zero in between). A nested call that finds the running invocation's connections already
   * closed opens fresh ones of its own.
   *
   * @throws TypeError when the Worker has no Hyperdrive binding by the configured name.
   * @throws Error when this instance delegates and no Hyperdrive database is connected, and whatever `work` throws.
   */
  async invocation<T>(work: () => Promise<T>): Promise<T> {
    const self = this.connected();
    const running = HYPERDRIVE_INVOCATION.getStore();
    if (running !== undefined && !running.closed) {
      // counted before the first await, so the outer work's end cannot close the connections under this one
      running.holders += 1;
      try {
        return await work();
      } finally {
        await self.release(running);
      }
    }
    const settings = self.settings as HyperdriveSettings;
    // read every invocation: the binding is the only holder of the credential, and it is never kept or logged
    const { connectionString } = readHyperdriveBinding(settings.binding);
    const driver = postgresConnectionOf(self.orm)
      .createKyselyDialect({ connectionString, max: settings.connections, min: 0 })
      .createDriver();
    await driver.init();
    const gate = new ConnectionGate(settings.connections, settings.nesting, settings.waitMs);
    const state: HyperdriveInvocationState = { driver, gate, holders: 1, closed: false };
    try {
      return await HYPERDRIVE_INVOCATION.run(state, work);
    } finally {
      await self.release(state);
    }
  }

  /**
   * Implements `Database.runDetached` through `runDetachedStep`, shared with `postgres`, on the driver that holds the
   * connection (this one, or the connected database for the container's instance).
   */
  override runDetached<T>(step: DetachedStep, work: () => Promise<T>): Promise<T> {
    const holder = this.connected();
    return runDetachedStep(holder.detachedSteps, holder.orm.em, step, work);
  }

  /**
   * Implements `Database.withScope`, documented there, through `runInScope` (as `postgres`): the settings are
   * transaction-local, so they end with the transaction on the pooled connection.
   *
   * @throws TypeError for a scope path that is not an `ltree` path.
   */
  withScope<T>(scopes: ScopeRef | readonly ScopeRef[], work: () => Promise<T>): Promise<T> {
    return runInScope(this, scopes, work);
  }

  /** Implements `Database.em`, documented there: the running transaction's or request's, else a fresh fork. */
  em(): EntityManager {
    return contextEntityManager(this.orm.em);
  }

  /** Implements `Database.detached` as `postgres` does: this instance's store, or the connected database's. */
  override detached(): DetachedStep | undefined {
    if (this.connection === undefined) return ACTIVE_DATABASE.current?.detached();
    return this.detachedSteps.getStore();
  }

  /**
   * Implements `Database.transaction`, documented there, through `runTransaction` (as `postgres`).
   *
   * @throws TypeError when `isolation`, `readOnly` or `retry` is asked inside a running transaction without
   *         `requiresNew`.
   */
  transaction<T>(work: () => Promise<T>, options: TransactionOptions = {}): Promise<T> {
    return runTransaction(this.em(), work, options);
  }

  /** Implements `Database.close`, documented there; the container's instance closes the connected database. */
  async close(): Promise<void> {
    if (this.connection === undefined) return this.connected().close();
    await closeConnectedOrm(this, this.orm);
  }

  /**
   * Ends one holder of an invocation's connections, and closes them when it was the last. A close failure is logged
   * and never replaces the work's own outcome.
   */
  private async release(state: HyperdriveInvocationState): Promise<void> {
    state.holders -= 1;
    if (state.holders > 0) return;
    // marked first: a straggler query of this invocation is refused with a clear error, never sent to an ended pool
    state.closed = true;
    await state.driver.destroy().catch((error: unknown) => {
      this.orm.config
        .getLogger()
        .warn(
          "info",
          `Closing the invocation's Hyperdrive connections failed: ${error instanceof Error ? error.message : String(error)}`,
        );
    });
  }

  /**
   * The driver that holds the ORM: this one, or for the container's instance the connected Hyperdrive database.
   *
   * @throws Error when this instance delegates and no Hyperdrive database is connected.
   */
  private connected(): HyperdriveDatabaseDriver {
    if (this.connection !== undefined) return this;
    const current = ACTIVE_DATABASE.current;
    if (current instanceof HyperdriveDatabaseDriver && current.connection !== undefined)
      return current;
    throw new Error(
      "The hyperdrive database is not connected: the Worker's boot (HyperdriveDatabaseDriver.connect) connects it before a call reaches the container's Database",
    );
  }
}

/**
 * The isolate's MikroORM instance from `options`. A function MikroORM had to generate at runtime fails in a Worker
 * with an `EvalError` (Workers forbid `new Function`); that one is answered with what to do about it: hand
 * `connect` the `compiledFunctions` that `compileOrmFunctions` (`@stackra/database/node`) made for the same entities.
 *
 * @throws Error naming the missing pre-compiled functions, with MikroORM's `EvalError` as its cause.
 */
function newWorkerOrm(options: Options): MikroORM {
  try {
    return new MikroORM(options);
  } catch (error) {
    if (!(error instanceof EvalError)) throw error;
    throw new Error(
      "MikroORM generated an entity function at runtime, which Workers forbid: pass HyperdriveDatabaseDriver.connect " +
        "the compiledFunctions that compileOrmFunctions (@stackra/database/node) made for the same entities, " +
        "regenerated whenever the entities or MikroORM change",
      { cause: error },
    );
  }
}

/**
 * `url` with its user and password taken out, so the isolate-wide ORM configuration never holds the credential.
 *
 * @throws TypeError when `url` is not a URL (the message never repeats it).
 */
function withoutCredentials(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = "";
    parsed.password = "";
    return parsed.toString();
  } catch {
    throw new TypeError("The Hyperdrive binding's connection string is not a URL");
  }
}

/**
 * The Postgres connection of `orm`, which builds the Kysely dialects.
 *
 * @throws TypeError when `orm` does not run MikroORM's Postgres driver.
 */
function postgresConnectionOf(orm: MikroORM): PostgreSqlConnection {
  const connection = orm.em.getConnection();
  if (!(connection instanceof PostgreSqlConnection))
    throw new TypeError("The hyperdrive database runs on MikroORM's Postgres driver only");
  return connection;
}
