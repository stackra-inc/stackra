/**
 * Stackra file contract:
 * Purpose: `contextEntityManager(root)`, the entity manager a MikroORM-backed `Database` answers from `em()`: the
 *          running transaction's, else the running request's, else a fresh fork of `root`. Shared by the Postgres
 *          (`./node`) and Hyperdrive (`./worker`) drivers, so both read the same context in the same order.
 * Boundary: pure over MikroORM's async-local contexts; never answers `root` itself (the global context, which
 *           `allowGlobalContext: false` refuses).
 * Runtime: node
 * Governing contract: ADR 0097 (MikroORM only here); ADR 0327 (decision 3: the transaction context).
 */
import { RequestContext, TransactionContext } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";

/**
 * The running transaction's or request's entity manager of `root`, else a fresh fork.
 *
 * @example
 * em(): EntityManager { return contextEntityManager(this.orm.em); }
 */
export function contextEntityManager(root: EntityManager): EntityManager {
  const context =
    TransactionContext.getEntityManager(root.name) ?? RequestContext.getEntityManager(root.name);
  return (context as EntityManager | undefined) ?? root.fork();
}
