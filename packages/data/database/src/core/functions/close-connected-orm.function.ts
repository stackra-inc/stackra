/**
 * Stackra file contract:
 * Purpose: `closeConnectedOrm(database, orm)`, the end of a MikroORM-backed `Database.close`: `database` stops being
 *          `Database.current()` (when it is), its connection gate is dropped, and the ORM closes. Shared by the
 *          Postgres (`./node`) and Hyperdrive (`./worker`) drivers.
 * Boundary: closes what `connect` opened only; the container's delegating instance never reaches it (it closes the
 *           connected database instead).
 * Runtime: node
 * Governing contract: ADR 0097 (MikroORM only here); ADR 0473 (decision 2: the connection gate).
 */
import type { MikroORM } from "@mikro-orm/postgresql";

import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { CONNECTION_GATES } from "#core/constants/connection-gates.constant";
import type { Database } from "#core/ports/database.port";

/**
 * Closes `orm`, the ORM `database` connected.
 *
 * @example
 * await closeConnectedOrm(this, this.orm);
 */
export async function closeConnectedOrm(database: Database, orm: MikroORM): Promise<void> {
  if (ACTIVE_DATABASE.current === database) ACTIVE_DATABASE.current = undefined;
  CONNECTION_GATES.delete(orm.em.getDriver());
  await orm.close(true);
}
