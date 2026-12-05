/**
 * Stackra file contract:
 * Purpose: `devPostgresEngineEnv(postgres)`, the values of the four engine daemon settings
 *          (`ENGINE_POSTGRES_SETTINGS`) that switch the engine's local database from its Docker driver to its external
 *          Postgres driver: `ENCORE_SQLDB_HOST` (`<host>:<port>`), `ENCORE_SQLDB_USER`, `ENCORE_SQLDB_PASSWORD` and
 *          `ENCORE_SQLDB_DATABASE`. A daemon started with them logs "using external postgres cluster" and makes no
 *          Docker call (the STA-3294 spike, on the delivered 1.58.10).
 * Boundary: pure. The daemon reads them only when it starts, and the engine client restarts a running daemon whose
 *           settings differ, so they are added only to a `--postgres` run's engine process, after
 *           `engineDaemonRefusal` found no daemon with other settings. The password is a value of the environment
 *           only, never printed.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 4 of the spike's plan; risk R1: the settings are undocumented).
 */
import type { ENGINE_POSTGRES_SETTINGS } from "#node/dev-postgres/constants/engine-postgres-settings.constant";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";

/**
 * The engine daemon settings for `postgres`.
 *
 * @param postgres - the checked dev Postgres.
 * @returns the four variables, by name.
 * @example
 * devPostgresEngineEnv(parseDevPostgresUrl("postgresql://postgres:pw@127.0.0.1:55432/postgres"));
 * // { ENCORE_SQLDB_HOST: "127.0.0.1:55432", ENCORE_SQLDB_USER: "postgres", ENCORE_SQLDB_PASSWORD: "pw",
 * //   ENCORE_SQLDB_DATABASE: "postgres" }
 */
export function devPostgresEngineEnv(
  postgres: DevPostgres,
): Readonly<Record<(typeof ENGINE_POSTGRES_SETTINGS)[number], string>> {
  return {
    ENCORE_SQLDB_HOST: `${postgres.host}:${postgres.port}`,
    ENCORE_SQLDB_USER: postgres.user,
    ENCORE_SQLDB_PASSWORD: postgres.password,
    ENCORE_SQLDB_DATABASE: postgres.database,
  };
}
