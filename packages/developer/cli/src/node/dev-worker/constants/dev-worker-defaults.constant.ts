/**
 * Stackra file contract:
 * Purpose: `DEV_WORKER_DEFAULTS`, the defaults of `stackra dev` for a service whose dev environment runs on Cloudflare
 *          Workers (`DevServiceRuntime.Worker`): the name the CLI's messages give the local runtime, the address it
 *          listens on and the port it falls back to (the gateway port the self-hosted runtime would take), where
 *          `wrangler dev` keeps the local state of Durable Objects, queues, KV and R2, the variable a developer's own
 *          Postgres comes from (`DATABASE_URL`), and PGlite's settings when none is set: the `pglite-server` program of
 *          `@electric-sql/pglite-socket`, its data folder, its connection limit, the approved contrib extensions it
 *          loads (ADR 0160, as `stackra db diff` loads them), the optional pgvector bundle and how long it may take to
 *          answer. Then the folder whose edits run gen again and how long the watcher waits after the last edit.
 * Boundary: data only; names, paths relative to the workspace root, ports and limits. No secret and no URL: a local
 *           Postgres address comes from the developer's environment, never from this file.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 3 and 11); ADR 0160 (approved extensions); STA-3294 (Q10: `stackra dev`
 *                     on Workers, no Docker); plan item A48 (no vendor name in the CLI's messages).
 */

/** The defaults of a local Workers dev run. */
export const DEV_WORKER_DEFAULTS = Object.freeze({
  /** What the CLI's messages call the local Workers process. */
  label: "the local Workers runtime",
  /** The program that serves the Worker on local workerd, with hot reload, queues and Durable Objects. */
  command: "wrangler",
  /** The address the Worker and PGlite listen on: this machine only. */
  host: "127.0.0.1",
  /** The port when the dev facts give the member none and no gateway: the self-hosted runtime's default. */
  port: 4000,
  /** Where `wrangler dev` keeps local state between runs, under the workspace root. */
  persistTo: ".stackra/dev/worker-state",
  /** The variables a developer's own local Postgres is read from, in order; PGlite starts when none is set. */
  databaseVariables: Object.freeze(["DATABASE_URL"]),
  /** PGlite as the dev database when no Postgres is given: no Docker, no install beyond the two packages. */
  pglite: Object.freeze({
    /** The server program of `@electric-sql/pglite-socket`. */
    command: "pglite-server",
    /** The packages a member installs to use it. */
    packages: Object.freeze(["@electric-sql/pglite", "@electric-sql/pglite-socket"]),
    /** Its data, one folder per service under the workspace root, kept between runs. */
    dataDir: ".stackra/dev/pglite",
    /** The connections its multiplexer serves at once. */
    maxConnections: 8,
    /** The approved contrib extensions PGlite ships (ADR 0160), loaded at start so the migrations create them. */
    extensions: Object.freeze(["ltree", "pg_trgm", "citext", "pgcrypto"]),
    /** pgvector, loaded when the member installs PGlite's bundle of it. */
    vector: Object.freeze({ package: "@electric-sql/pglite-pgvector", extension: "vector" }),
    /** The role and database of its connection string; PGlite takes any password. */
    user: "postgres",
    database: "postgres",
    /** How long it may take to accept a connection before dev stops with its output. */
    readyTimeoutMs: 30_000,
  }),
  /** The member folder whose edits run gen again, so new actions, routes and queues reach the running Worker. */
  watch: "src",
  /** How long the watcher waits after the last edit before it runs gen. */
  regenerateDelayMs: 300,
} as const);
