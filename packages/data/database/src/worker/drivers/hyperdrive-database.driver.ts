/**
 * Stackra file contract:
 * Purpose: the Hyperdrive driver of the `Database` port (`database.driver: "hyperdrive"`), the only database of the
 *          Workers target (ADR 0542 decision 3): MikroORM with `pg` over the connection string of the Hyperdrive binding
 *          named by `database.hyperdrive.binding`. `connect` builds the isolate's ORM configuration and metadata once
 *          (no socket); `invocation(work)` opens this invocation's connection, runs `work` with it as the running
 *          context, and closes it, because Workers forbid reusing an I/O object across invocations.
 * Boundary: the same row-level isolation as `postgres`: `withScope` sets `app.scope_id`, `app.scope_path` and
 *           `app.scope_paths` with `set_config(..., true)` inside the transaction, so a pooled connection never carries
 *           one tenant's settings into another's transaction, and an unscoped read sees no row (fail closed).
 *           Statement, lock and idle timeouts are `set local` per transaction. No session-level advisory lock, no
 *           `LISTEN`, no SQL `PREPARE`. Migrations never run here: Runway runs them over a direct connection from CI
 *           (`assertDirectConnection`). `Database.current()` answers this driver for the isolate; its `em()` reads the
 *           running invocation's context (AsyncLocalStorage under `nodejs_compat`), so concurrent invocations in one
 *           isolate never share a connection. Built with no ORM (the container's instance), it delegates to
 *           `Database.current()`, as `postgres` does.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5); ADR 0014; ADR 0097; ADR 0327; `.agents/rules/tenancy.md`.
 */
import type { EntityManager } from "@mikro-orm/postgresql";
import { Driver } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";

import { Database } from "#core/ports/database.port";
import type { TransactionOptions } from "#core/types/transaction-options.type";
import type { HyperdriveDatabaseOptions } from "#worker/types/hyperdrive-database-options.type";

/** The message of a stub method that lane `data` fills. */
const NOT_YET = "not implemented in contract: HyperdriveDatabaseDriver (STA-3397, lane data)";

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
  /**
   * Connects the isolate's database (configuration and metadata, no socket) and makes it `Database.current()`.
   *
   * @throws Error always, until lane `data` fills it; then a `TypeError` when the binding is missing.
   */
  static connect(_options: HyperdriveDatabaseOptions): Promise<HyperdriveDatabaseDriver> {
    return Promise.reject(new Error(NOT_YET));
  }

  /**
   * Runs `work` with this invocation's Hyperdrive connection open, and closes it after.
   *
   * @throws Error always, until lane `data` fills it.
   */
  invocation<T>(_work: () => Promise<T>): Promise<T> {
    throw new Error(NOT_YET);
  }

  /**
   * `em` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  em(): EntityManager {
    throw new Error(NOT_YET);
  }

  /**
   * `transaction` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  transaction<T>(_work: () => Promise<T>, _options?: TransactionOptions): Promise<T> {
    throw new Error(NOT_YET);
  }

  /**
   * `withScope` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  withScope<T>(_scopes: ScopeRef | readonly ScopeRef[], _work: () => Promise<T>): Promise<T> {
    throw new Error(NOT_YET);
  }

  /**
   * `close` of the port, declared by the contract.
   *
   * @throws Error always, until lane `data` fills it.
   */
  close(): Promise<void> {
    throw new Error(NOT_YET);
  }
}
