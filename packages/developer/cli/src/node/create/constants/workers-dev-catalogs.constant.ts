/**
 * Stackra file contract:
 * Purpose: `WORKERS_DEV_CATALOGS`, the catalog versions of what each service of a `stackra create --target workers`
 *          app needs so `stackra dev` runs it on the first try (STA-3707). On a Workers dev runtime `stackra
 *          dev` starts `wrangler dev` from the service's own bins and, with no `DATABASE_URL`, `pglite-server` from
 *          `@electric-sql/pglite-socket`; a fresh app had neither ("cannot start the local Workers runtime: ENOENT"),
 *          and under `catalogMode: strict` it could not add them without catalog entries. `create` adds these
 *          versions to the app's `pnpm-workspace.yaml` when its starter lacks them; `WORKERS_DEV_DEPENDENCIES` names
 *          the devDependencies that point at them.
 * Boundary: data only. A test holds `wrangler` equal to this repository's `deploy` catalog and `@electric-sql/pglite`
 *           equal to its default catalog, so a bump there fails until this table follows it. `@electric-sql/pglite-
 *           socket` is not in this repository's catalogs (nothing here runs it): each release pins one PGlite as an
 *           exact peer (0.2.18 peers PGlite 0.5.15 and pglite-pgvector 0.0.16), so `PGLITE_SOCKET_PEER` names the
 *           PGlite it was picked for and the same test fails when the PGlite pin moves without it.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 9: the Workers target is opt in at create); ADR 0515 (`create`); versions
 *                     policy (catalogs, exact pins); STA-3707.
 */

/** Catalog name to its entries (`default` is the unnamed `catalog:`), read before `SERVICE_CATALOGS`. */
export const WORKERS_DEV_CATALOGS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  default: {
    // The in-process Postgres the socket server serves; the same pin as `SERVICE_CATALOGS`.
    "@electric-sql/pglite": "0.5.15",
    // `pglite-server`, the Postgres wire protocol over PGlite that `stackra dev` starts when no DATABASE_URL is set.
    "@electric-sql/pglite-socket": "0.2.18",
  },
  // The local Workers runtime (`wrangler dev`); the same pin as this repository's `catalog:deploy`.
  deploy: { wrangler: "4.148.0" },
};
