/**
 * Stackra file contract:
 * Purpose: `directSessionUrl(pooledHosts?)`, the connection string the migration and seed runners open their one
 *          session on: `directDatabaseUrl()`, refused by `assertDirectConnection` when it reaches Postgres through
 *          Hyperdrive or a transaction pool, because their session `SET`s, the migration lock and the seed's
 *          `begin`/`commit` frame need one real session.
 * Boundary: reads the environment only, never connects and never logs the value; `openMigrationSession` and
 *           `openSeedSession` call it before they connect.
 * Runtime: node
 * Governing contract: ADR 0473 (decision 3: the direct URL); ADR 0542 (decision 3: migrations and seeds never run
 *                     through a pool).
 */
import { DATABASE_CONFIG_SCHEMA } from "#core/constants/database-config-schema.constant";
import { assertDirectConnection } from "#core/functions/assert-direct-connection.function";
import { directDatabaseUrl } from "#node/functions/direct-database-url.function";

/**
 * The direct connection string, checked to be no pooled one.
 *
 * @param pooledHosts - the host suffixes of pooled connections to refuse (`database.hyperdrive.pooledHosts`); the
 *                      shipped default when the caller has no config at hand.
 * @throws Error when neither `DATABASE_DIRECT_URL` nor `DATABASE_URL` is set.
 * @throws RangeError when the URL reaches Postgres through Hyperdrive or a transaction pool.
 * @example
 * const url = directSessionUrl(); // DATABASE_DIRECT_URL, else DATABASE_URL, never a Hyperdrive host
 */
export function directSessionUrl(pooledHosts?: readonly string[]): string {
  const url = directDatabaseUrl();
  assertDirectConnection(
    url,
    pooledHosts ?? DATABASE_CONFIG_SCHEMA.shape.hyperdrive.parse(undefined).pooledHosts,
  );
  return url;
}
