/**
 * Stackra file contract:
 * Purpose: `sharesSession(em)`, whether a `requiresNew` transaction asked on `em` must run as a savepoint of the
 *          running transaction instead of on a connection of its own (STA-3793): `em` is inside a transaction and its
 *          database serves one session (`SHARED_SESSIONS`, the dev run on PGlite).
 * Boundary: reads only. An entity manager with no `getDriver` (a test double) shares nothing, as `holdConnection` treats
 *           one as a database with no gate. Outside a transaction it answers false: a `requiresNew` there opens the one
 *           connection itself, so nothing waits on another session.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); ADR 0136 (decision 2); STA-3793.
 */
import type { EntityManager } from "@mikro-orm/postgresql";

import { SHARED_SESSIONS } from "#core/constants/shared-sessions.constant";

/**
 * Whether `requiresNew` on `em` runs in the running transaction's session.
 *
 * @example
 * if (requiresNew === true && sharesSession(em)) return runInSharedSession(em, () => work());
 */
export function sharesSession(em: EntityManager): boolean {
  if (typeof em.getDriver !== "function" || !em.isInTransaction()) return false;
  return SHARED_SESSIONS.has(em.getDriver() as object);
}
