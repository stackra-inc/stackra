/**
 * Stackra file contract:
 * Purpose: `ENGINE_POSTGRES_SETTINGS`, the names of the four engine daemon settings that switch the engine's local
 *          database from its Docker driver to its external Postgres driver: `ENCORE_SQLDB_HOST`, `ENCORE_SQLDB_USER`,
 *          `ENCORE_SQLDB_PASSWORD` and `ENCORE_SQLDB_DATABASE`. The STA-3294 spike found them in the delivered 1.58.10
 *          binary; the engine documents none of them (risk R1).
 * Boundary: names only. `devPostgresEngineEnv` gives their values; `engineDaemonSettings` reads only these names from
 *           a running daemon, and nothing else of its environment.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 4 of the spike's plan).
 */

/** The engine daemon's external Postgres settings, by name. */
export const ENGINE_POSTGRES_SETTINGS = [
  "ENCORE_SQLDB_HOST",
  "ENCORE_SQLDB_USER",
  "ENCORE_SQLDB_PASSWORD",
  "ENCORE_SQLDB_DATABASE",
] as const;
