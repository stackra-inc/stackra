/**
 * Stackra file contract:
 * Purpose: `RoutedKyselyDriver`, the one Kysely driver the isolate's MikroORM holds: every connection it acquires comes
 *          from the running invocation's own driver (`current()`), and every later step on that connection (begin,
 *          savepoint, commit, rollback, release) goes back to the driver that handed it out.
 * Boundary: holds no connection and no pool of its own: `init` and `destroy` do nothing, because each invocation's
 *           driver is opened and destroyed by `HyperdriveDatabaseDriver.invocation`. A connection is remembered only
 *           between its acquire and its release (a `WeakMap`, so nothing outlives the invocation). A step on a
 *           connection this driver did not hand out is an `Error`: it would mean a connection crossed invocations,
 *           which Workers refuse.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3: one connection per invocation, never shared).
 */
import type { KyselyConnection } from "#worker/types/kysely-connection.type";
import type { KyselyDriver } from "#worker/types/kysely-driver.type";

/** The options Kysely passes to an abortable step (`acquireConnection`, `releaseConnection`). */
type AbortOptions = Parameters<KyselyDriver["acquireConnection"]>[0];

/** The isolation and access mode of a transaction Kysely begins. */
type TransactionSettings = Parameters<KyselyDriver["beginTransaction"]>[1];

/** The query compiler Kysely passes to the savepoint steps. */
type CompileQuery = Parameters<NonNullable<KyselyDriver["savepoint"]>>[2];

/**
 * Routes every connection to the running invocation's driver.
 *
 * @example
 * const driver = new RoutedKyselyDriver(() => requireInvocation().driver);
 */
export class RoutedKyselyDriver implements KyselyDriver {
  /** The driver that handed out each connection still acquired. */
  private readonly owners = new WeakMap<KyselyConnection, KyselyDriver>();

  /** The running invocation's driver; throws outside an invocation. */
  private readonly current: () => KyselyDriver;

  /**
   * @param current - answers the running invocation's driver, or throws when no invocation runs.
   */
  constructor(current: () => KyselyDriver) {
    this.current = current;
  }

  /** Nothing to open: each invocation opens its own driver. */
  async init(): Promise<void> {
    // the isolate holds no socket; `HyperdriveDatabaseDriver.invocation` initialises each invocation's driver
  }

  /**
   * A connection of the running invocation's driver.
   *
   * @throws Error when no invocation runs (from `current`).
   */
  async acquireConnection(options?: AbortOptions): Promise<KyselyConnection> {
    const driver = this.current();
    const connection = await driver.acquireConnection(options);
    this.owners.set(connection, driver);
    return connection;
  }

  /** Begins a transaction on `connection`, through the driver that handed it out. */
  beginTransaction(connection: KyselyConnection, settings: TransactionSettings): Promise<void> {
    return this.ownerOf(connection).beginTransaction(connection, settings);
  }

  /** Commits the transaction on `connection`. */
  commitTransaction(connection: KyselyConnection): Promise<void> {
    return this.ownerOf(connection).commitTransaction(connection);
  }

  /** Rolls back the transaction on `connection`. */
  rollbackTransaction(connection: KyselyConnection): Promise<void> {
    return this.ownerOf(connection).rollbackTransaction(connection);
  }

  /**
   * Opens a savepoint on `connection`.
   *
   * @throws Error when the owning driver cannot open savepoints (never for Postgres).
   */
  async savepoint(
    connection: KyselyConnection,
    name: string,
    compile: CompileQuery,
  ): Promise<void> {
    const owner = this.ownerOf(connection);
    if (owner.savepoint === undefined) throw new Error("The database driver has no savepoints");
    await owner.savepoint(connection, name, compile);
  }

  /**
   * Rolls `connection` back to a savepoint.
   *
   * @throws Error when the owning driver cannot roll back to savepoints (never for Postgres).
   */
  async rollbackToSavepoint(
    connection: KyselyConnection,
    name: string,
    compile: CompileQuery,
  ): Promise<void> {
    const owner = this.ownerOf(connection);
    if (owner.rollbackToSavepoint === undefined)
      throw new Error("The database driver has no savepoints");
    await owner.rollbackToSavepoint(connection, name, compile);
  }

  /**
   * Releases a savepoint on `connection`.
   *
   * @throws Error when the owning driver cannot release savepoints (never for Postgres).
   */
  async releaseSavepoint(
    connection: KyselyConnection,
    name: string,
    compile: CompileQuery,
  ): Promise<void> {
    const owner = this.ownerOf(connection);
    if (owner.releaseSavepoint === undefined)
      throw new Error("The database driver has no savepoints");
    await owner.releaseSavepoint(connection, name, compile);
  }

  /** Gives `connection` back to the driver that handed it out and forgets it. */
  async releaseConnection(connection: KyselyConnection, options?: AbortOptions): Promise<void> {
    const owner = this.ownerOf(connection);
    this.owners.delete(connection);
    await owner.releaseConnection(connection, options);
  }

  /** Nothing to close: each invocation destroys its own driver. */
  async destroy(): Promise<void> {
    // the isolate holds no socket; `HyperdriveDatabaseDriver.invocation` destroys each invocation's driver
  }

  /**
   * The driver that handed out `connection`.
   *
   * @throws Error when this driver did not hand it out (a connection crossed invocations).
   */
  private ownerOf(connection: KyselyConnection): KyselyDriver {
    const owner = this.owners.get(connection);
    if (owner === undefined)
      throw new Error(
        "A Hyperdrive connection was used after its invocation released it: every query runs inside the invocation that opened its connection",
      );
    return owner;
  }
}
