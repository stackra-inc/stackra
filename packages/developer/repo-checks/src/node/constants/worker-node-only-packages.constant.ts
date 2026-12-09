/**
 * Stackra file contract:
 * Purpose: `WORKER_NODE_ONLY_PACKAGES`, the npm packages a driver a Worker may load never reaches (ADR 0542 amendment of
 *          2026-12-09): native addons and the TCP database and cache clients workerd cannot run, or that the driver
 *          contract keeps out (Postgres is reached through the `Database` port only, which the Workers target binds to
 *          the `hyperdrive` driver). `workerDriverClosure` refuses an import of any of them, or of a subpath of one.
 * Boundary: data only; a reviewed list, not a guess about every package. A Node built-in written without `node:`
 *           (`fs`, `net`) is not listed here: the closure rule reads it as the `node:` module and holds it to
 *           `WORKER_NODE_BUILTINS`. Packages outside the workspace are not walked, so a third-party package that
 *           reaches a Node-only module itself is caught here or by the `worker` test tier, not by the closure.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 5; amendment of 2026-12-09); `DriverOptions.runtimes`; STA-3921.
 */

/** Package names refused anywhere in a Workers driver's import closure. */
export const WORKER_NODE_ONLY_PACKAGES: readonly string[] = [
  "argon2",
  "bcrypt",
  "better-sqlite3",
  "chokidar",
  "fs-extra",
  "ioredis",
  "mysql2",
  "pg",
  "pg-native",
  "pg-pool",
  "postgres",
  "redis",
  "sharp",
];
