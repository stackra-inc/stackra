/**
 * Stackra file contract:
 * Purpose: `WORKER_NODE_BUILTINS`, the one allow-list of `node:` modules Worker code may reach (ADR 0542 Enforcement and
 *          its amendment of 2026-12-09): the modules workerd provides under the `nodejs_compat` flag every Stackra
 *          Worker sets (gen's `emitWorkerFacts`), which this repository has reviewed for Worker code. Two rules read it:
 *          `checkWorkerImports` (each `src/worker/` file's own imports) and `workerDriverClosure` (the whole static
 *          import closure of every driver a Worker may load).
 * Boundary: data only. Adding a module is a reviewed change here, never an exception in a file. A module Cloudflare
 *           lists as supported is not enough: the driver contract (`DriverOptions.runtimes`) also keeps out the
 *           filesystem (`node:fs`, a per-isolate virtual disk on workerd), raw TCP clients (`node:net`, `node:tls`;
 *           Postgres goes through the `Database` port and Hyperdrive), `node:child_process`, `node:http` servers and the
 *           import-only stubs. A subpath (`node:timers/promises`) is its own row. Checked against Cloudflare's list on
 *           2026-12-09: https://developers.cloudflare.com/workers/runtime-apis/nodejs/ (every module below is marked
 *           supported there; `node:timers/promises` is part of the Timers API).
 * Runtime: node
 * Governing contract: ADR 0542 (Enforcement; decision 5: what a Worker loads; amendment of 2026-12-09); STA-3921.
 */

/** The `node:` modules Worker code may import, directly or through anything it imports. */
export const WORKER_NODE_BUILTINS: readonly string[] = [
  "node:assert",
  "node:async_hooks",
  "node:buffer",
  "node:crypto",
  "node:diagnostics_channel",
  "node:events",
  "node:path",
  "node:stream",
  "node:string_decoder",
  "node:timers",
  "node:timers/promises",
  "node:url",
  "node:util",
  "node:zlib",
];
