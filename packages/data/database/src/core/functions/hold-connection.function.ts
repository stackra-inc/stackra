/**
 * Stackra file contract:
 * Purpose: `holdConnection(em, work, requiresNew)`, how a transaction that takes a connection of its own (a top-level
 *          one, or a `requiresNew` one) waits for its place in its database's `ConnectionGate` before it opens.
 * Boundary: internal to the transaction paths of this package (`runTransaction`, `CrudService`'s own-transaction
 *           writes). A savepoint inside a running transaction takes no connection and runs at once, as does every
 *           transaction of a database with no gate. An entity manager with no `getDriver` (a hand-made test double
 *           of `em`, in this repository or a consumer app) has no gate either, so its work runs at once (STA-2951).
 * Runtime: node
 * Governing contract: ADR 0473 (the 2026-11-26 note: the gate); ADR 0136 (decision 2); STA-1716; STA-2951.
 */
import type { EntityManager } from "@mikro-orm/postgresql";

import { CONNECTION_GATES } from "#core/constants/connection-gates.constant";

/**
 * Runs `work`, which opens a transaction on `em`, once the gate admits it. The gate is found by `em`'s driver; an
 * entity manager without one (a test double that leaves `getDriver` out) is treated as a database with no gate.
 *
 * @throws RangeError when the chain would hold more connections than the pool has (`ConnectionGate.hold`).
 * @throws ConnectionPoolExhaustedError when no place came free within the pool's `acquireTimeout`.
 * @example
 * return holdConnection(em, () => em.transactional(run), true);
 */
export function holdConnection<T>(
  em: EntityManager,
  work: () => Promise<T>,
  requiresNew = false,
): Promise<T> {
  const driver: object | undefined =
    typeof em.getDriver === "function" ? (em.getDriver() as object) : undefined;
  const gate = driver === undefined ? undefined : CONNECTION_GATES.get(driver);
  if (gate === undefined || (!requiresNew && em.isInTransaction())) return work();
  return gate.hold(work);
}
