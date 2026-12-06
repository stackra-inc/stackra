/**
 * Stackra file contract:
 * Purpose: `WORKER_NODE_BUILTINS`, the `node:` modules a `src/worker/` file may import (ADR 0542 Enforcement): the ones
 *          workerd provides under the `nodejs_compat` flag every Stackra Worker sets, which this repository has
 *          reviewed for Worker code.
 * Boundary: data only; `checkWorkerImports` reads it. Adding a module is a reviewed change here (a module workerd only
 *           stubs, `node:fs`, `node:net`, `node:child_process`, stays out), never an exception in a file.
 * Runtime: node
 * Governing contract: ADR 0542 (Enforcement; decision 5: what a Worker loads).
 */

/** The `node:` modules Worker code may import. */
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
  "node:url",
  "node:util",
  "node:zlib",
];
