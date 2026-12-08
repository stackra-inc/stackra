/**
 * Stackra file contract:
 * Purpose: `WORKER_DEV_SETTINGS`, the settings of a service's local Workers run (`stackra dev` when the dev
 *          environment sends services to `cloudflare-workers`): the environment it runs as (`dev`), the variables that
 *          tell `@stackra/app/worker` it runs on a developer machine (`STACKRA_WORKER_PLATFORM=local`, the value its
 *          `WORKER_PLATFORM.machines.local` reads, and `STACKRA_ENVIRONMENT=dev`), the stand-in Hyperdrive id a local
 *          config needs (wrangler never sends it anywhere: the local connection string replaces it), the variable
 *          prefix `wrangler dev` reads that connection string from (`CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_`
 *          and the binding), the consumer limits of every local queue (a message is delivered within a second), and
 *          the route `wrangler dev --test-scheduled` fires a Cron Trigger on (`/__scheduled?cron=<expression>`), and the
 *          marker of the local dev run (`devRun`, STA-3793): the variable `stackra dev` writes into `.dev.vars` naming
 *          the run's dev database (`pglite`, `postgres` or `none`), which `@stackra/app/worker`'s `workerDevRun` reads
 *          so the generated boot seeds the dev owner and keeps PGlite to one session.
 * Boundary: data only; every value is a name or a limit, never a secret or an address. The platform variable and the
 *           dev run marker are the ones `WORKER_RESERVED_VARIABLES` keeps out of every deployed Worker, and only this
 *           local run sets them; the names are repeated here, not imported, because Runway does not depend on the
 *           runtime package (`WORKER_PLATFORM` and `WORKER_DEV_RUN` of `@stackra/app/worker` hold the same strings).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 3 and 4); ADR 0296 (amendment 2026-11-26: the environment comes from the
 *                     runtime only); STA-3294 (Q10: `stackra dev` on Workers, no Docker); STA-3793 (the dev run marker).
 */

/** The settings of a local Workers dev run. */
export const WORKER_DEV_SETTINGS = Object.freeze({
  /** The Runway environment a local Workers run serves: its config values and its queue names. */
  environment: "dev",
  /** The plain vars of the local Worker: a developer machine running `dev`. */
  vars: Object.freeze({ STACKRA_WORKER_PLATFORM: "local", STACKRA_ENVIRONMENT: "dev" }),
  /** The id a local Hyperdrive binding carries; wrangler needs one, the local connection string replaces it. */
  hyperdriveId: "00000000000000000000000000000000",
  /** `wrangler dev` reads a Hyperdrive binding's local connection string from this prefix and the binding name. */
  hyperdriveLocalVariablePrefix: "CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_",
  /** Every local queue consumer: batches of up to ten, delivered after at most one second. */
  consumer: Object.freeze({ maxBatchSize: 10, maxBatchTimeout: 1, maxRetries: 3 }),
  /** The route `wrangler dev --test-scheduled` runs the `scheduled` handler on, with `?cron=<expression>`. */
  scheduledPath: "/__scheduled",
  /**
   * The marker of the local dev run (STA-3793), written by `stackra dev` into `.dev.vars` (never a deployed config):
   * its value names the run's dev database, so the boot seeds in dev and keeps PGlite, one session, to one connection.
   */
  devRun: Object.freeze({
    variable: "STACKRA_WORKER_DEV_RUN",
    values: Object.freeze({ pglite: "pglite", postgres: "postgres", none: "none" }),
  }),
} as const);
