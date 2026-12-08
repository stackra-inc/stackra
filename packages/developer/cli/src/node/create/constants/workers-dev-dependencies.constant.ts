/**
 * Stackra file contract:
 * Purpose: `WORKERS_DEV_DEPENDENCIES`, the devDependencies `stackra create --target workers` gives each service so
 *          `stackra dev` finds its local runtime on the first run (STA-3707): `wrangler` for `wrangler dev` (the
 *          local Workers runtime, started from the service's own bins) and `@electric-sql/pglite-socket` with its
 *          `@electric-sql/pglite` peer for `pglite-server` (the Postgres `stackra dev` serves when no DATABASE_URL
 *          is set). Catalog specifiers only; the versions are `WORKERS_DEV_CATALOGS`.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 9: the Workers target is opt in at create); versions policy (catalogs);
 *                     STA-3707.
 */

/** The devDependencies each service of a Workers app gets, name to catalog specifier. */
export const WORKERS_DEV_DEPENDENCIES: Readonly<Record<string, string>> = {
  "@electric-sql/pglite": "catalog:",
  "@electric-sql/pglite-socket": "catalog:",
  wrangler: "catalog:deploy",
};
