/**
 * Stackra file contract:
 * Purpose: `DIRECT_DATABASE_URL_VARIABLE`, the variable the migrator reads its direct (non-pooled) connection from
 *          (`directDatabaseUrl` of `@stackra/database/node`, `DATABASE_DIRECT_URL`). A Workers service deploy maps the
 *          member's `service.migrationsUrl` secret to it for the one `stackra db migrate` command.
 * Boundary: a name only, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3: migrations never over Hyperdrive); ADR 0473 (decision 3).
 */

/** The variable the migrator reads its direct connection from (`directDatabaseUrl` of `@stackra/database/node`). */
export const DIRECT_DATABASE_URL_VARIABLE = "DATABASE_DIRECT_URL";
