/**
 * Stackra file contract:
 * Purpose: `WORKER_DEV_RUN`, the variable that marks an isolate as the local `stackra dev` run of a Workers service
 *          (STA-3793) and the values it takes: the dev database `stackra dev` started for the run. `pglite` is PGlite
 *          served by `pglite-server`, one Postgres session behind a multiplexer; `postgres` is a developer's own
 *          Postgres from `DATABASE_URL`; `none` is a service with no database. `workerDevRun` reads it, and the
 *          generated Workers boot seeds the dev owner only when it answers, and keeps every invocation on one session
 *          when the value is `pglite`.
 * Boundary: data only. Only `stackra dev` writes `variable`, into the `.dev.vars` file `wrangler dev` reads
 *           (`WORKER_DEV_SETTINGS.devRun` of @stackra/runway holds the same name), and `wrangler deploy` never reads
 *           that file. Runway refuses the name as a var or secret of a deployed Worker (`WORKER_RESERVED_VARIABLES`),
 *           so a deployed config can never carry it. Even if one did, `workerDevRun` also needs the developer-machine
 *           platform report (`WORKER_PLATFORM`) and the `dev` environment, which the reader refuses on a deployed
 *           platform.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 and 3); ADR 0296 (amendment 2026-11-26: the environment comes from the
 *                     runtime only); STA-3793.
 */

/** The local dev run marker of a Workers isolate. */
export const WORKER_DEV_RUN = Object.freeze({
  /** The binding `stackra dev` sets on the local Worker; never set for a deployment. */
  variable: "STACKRA_WORKER_DEV_RUN",
  /** The values it takes: the dev database of the run. */
  values: Object.freeze({
    /** PGlite through `pglite-server`: one Postgres session, so an invocation keeps to one connection. */
    pglite: "pglite",
    /** The developer's own Postgres (`DATABASE_URL`): sessions as many as the pool asks for. */
    postgres: "postgres",
    /** A service with no database. */
    none: "none",
  }),
} as const);
