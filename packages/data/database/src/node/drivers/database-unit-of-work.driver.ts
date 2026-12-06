/**
 * Stackra file contract:
 * Purpose: `DatabaseUnitOfWorkDriver`, the action pipeline's `UnitOfWork` on the connected database: an action's
 *          `handle` runs in one transaction, so every `CrudService` write it makes commits or rolls back together, and
 *          the models it changed flush once at commit, under the action's statement `timeout` when it declares one. A database error the commit raises
 *          (a stale version, a unique or foreign-key violation, a deadlock) leaves as its refusal (`translateDbError`).
 * Boundary: a driver of the @stackra/actions port (driver name `database`); it reads `Database.current()`, so it needs
 *           no wiring of its own. External calls belong in `afterCommit`, which the pipeline runs after this resolves.
 *           It also runs on the Workers target (`runtimes: ["node", "worker"]`, ADR 0542 decision 5): it imports no
 *           Node-only module (no `node:fs`, no TCP client) and reaches Postgres only through the `Database` port, which
 *           the Workers target binds to the `hyperdrive` driver.
 * Runtime: node
 * Governing contract: ADR 0136 (decision 2: one transaction per action); ADR 0098 (the pipeline); ADR 0142 (drivers).
 */
import { UnitOfWork } from "@stackra/actions/contracts";
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";

import { translateDbError } from "#core/functions/translate-db-error.function";
import { Database } from "#core/ports/database.port";

/**
 * The unit of work on the database.
 *
 * @example
 * // generated wiring: { port: UnitOfWork, candidates: { database: () => import("@stackra/database/node").then((m) => m.DatabaseUnitOfWorkDriver) } }
 */
export class DatabaseUnitOfWorkDriver extends Driver(UnitOfWork, { runtimes: ["node", "worker"] }) {
  /** Runs `work` in a transaction of the connected database, with the action's statement timeout when given. */
  async transaction<T>(
    work: () => Promise<T>,
    options?: { readonly timeout?: Duration },
  ): Promise<T> {
    const timeout = options?.timeout;
    try {
      return await Database.current().transaction(work, timeout === undefined ? {} : { timeout });
    } catch (error) {
      throw translateDbError(error);
    }
  }

  /** Whether the connected database already runs a transaction in this context. */
  override inTransaction(): boolean {
    return Database.current().em().isInTransaction();
  }
}
