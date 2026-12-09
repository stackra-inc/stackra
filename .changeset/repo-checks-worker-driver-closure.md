---
"@stackra/repo-checks": minor
"@stackra/cli": patch
"@stackra/container": patch
"@stackra/gen": patch
---

A driver a Cloudflare Worker may load now has its whole import closure checked (ADR 0542 amendment of 2026-12-09, STA-3921). The new `worker-driver-closure` rule runs in `stackra validate --repository`, so in `pnpm validate`. It reads every driver from the committed manifests. For each driver gen's Workers wiring keeps, it walks the static imports inside the workspace: relative imports, `#...` imports and `@stackra/*` packages. It fails on any `node:` module outside `WORKER_NODE_BUILTINS`, and on any package of the new `WORKER_NODE_ONLY_PACKAGES` (`pg`, `ioredis`, `sharp`, ...), and it prints the import chain. Before, only gen's `nodejs_compat` flag kept these drivers working, and a later Node-only import would have failed only at run time.

`WORKER_NODE_BUILTINS` is now the one `nodejs_compat` allow-list, linked to Cloudflare's Node.js compatibility page. It gains `node:timers/promises`. `workerDriverClosure` returns a row per driver: port, driver, runtimes, whether a Worker may load it, and whether its closure is clean, with each violation's chain. `stackra validate --repository --json` reports the rows as `workerDrivers`. `runtimeImportsOf` and `checkWorkerDriverClosure` are exported too. The `DriverOptions.runtimes` docs and the gen README name the check.
