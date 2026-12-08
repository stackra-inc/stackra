# @stackra/vitest-config

Shared vitest presets. A workspace's `vitest.config.ts` is:

```ts
import { defineConfig, mergeConfig } from "vitest/config";
import { stackraVitest } from "@stackra/vitest-config";
import { withCoverage } from "@stackra/vitest-config/coverage";

export default mergeConfig(
  stackraVitest,
  defineConfig(withCoverage({ test: { include: ["src/**/__tests__/**/*.test.ts"] } })),
);
```

| Export                | Use for                                                         |
| --------------------- | --------------------------------------------------------------- |
| `.` / `./preset`      | every Node library                                              |
| `./preset-decorators` | the DI tier (legacy decorators, no metadata emission; ADR-0005) |
| `./preset-react`      | React libraries and the console app (jsdom)                     |
| `./coverage`          | `withCoverage`, the shared coverage gate at each member's floor |
| `./int`               | `intTier`, the integration tier (`test:int`) of a member        |
| `./contract`          | `contractTier`, the contract tier (`test:contract`) of a member |
| `./worker`            | `workerTier` and the workerd harness (`test:worker`, ADR 0542)  |
| `./generated`         | `loadGeneratedConfig`, gen's member config or its stand-in      |
| `./load`              | `loadTier`, the k6 load tier (`test:load`) of a member          |

An authored member config merges gen's `.stackra/vitest.config.ts` through `loadGeneratedConfig`, never a static import,
so it still loads on a fresh clone, before `stackra gen` has run (STA-2939). Without the generated file it returns the
decorators preset rooted at the member with the unit tier, warns once that `pnpm gen` has not run, and leaves out the
generated setup (wiring, registrations, `#stackra/*`), so a test that needs it still fails until gen runs:

```ts
import { loadGeneratedConfig } from "@stackra/vitest-config/generated";

const generated = await loadGeneratedConfig(new URL("./.stackra/vitest.config.ts", import.meta.url));
```

The repository root's `vitest.config.ts` lists every member config as a Vitest project, so the VS Code Vitest extension
loads one config (`vitest.rootConfig` in `.vscode/settings.json`).

`withCoverage` reads the member's name from the `package.json` in the config's `root` (else the working directory a
`test:coverage` script runs in) and applies its floor (ADR 0182 decision 2): lines and functions 80, branches 70
(`COVERAGE_THRESHOLDS`), or 90/90/80 (`STRICT_COVERAGE_THRESHOLDS`) for the packages in `STRICT_COVERAGE_PACKAGES`:
every `packages/security` package, plus actions, outbox, workflow, versioning and validation. `coverageThresholdsFor(name)`
answers the floor of one package. A member that cannot meet its floor lowers one threshold in its own
`vitest.config.ts` with the reason (`withCoverage(config, { thresholds: { branches: 75 } })`). `pnpm test:coverage`
runs the gate over packages and services; `pnpm verify:box` and `stackra check --with-tests` run it.

The base preset sets `pool: "forks"`, `maxWorkers` at half the CPUs (`STACKRA_TEST_MAX_WORKERS` overrides it),
`testTimeout` 30 s and `hookTimeout` 60 s, because service tests boot a PGlite (3 to 4 s of CPU each). `intTier` keeps
`fileParallelism: false`. `loadTier` runs one file and one test at a time with no retry and a two-hour timeout, since
each `.load.test.ts` soaks its subject under k6 for as long as `STACKRA_LOAD_DURATION` says.

The `.` entry adds the role presets, one per member role (they are what `stackra gen` writes into each member's
`.stackra/vitest.config.ts`):

| Role            | Use for                                   | What it sets                                                                             |
| --------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `libraryPreset` | packages                                  | `servicePreset` under the coverage gate, plus jsdom `react` and `native` projects        |
| `servicePreset` | services                                  | legacy decorators; a `unit` project (`*.test.ts`) and an `int` project (`*.int.test.ts`) |
| `appPreset`     | web and desktop apps                      | jsdom and legacy decorators; a node project per `nodeFolders` entry; `exclude` for e2e   |
| `mobilePreset`  | the mobile app                            | jsdom and legacy decorators over every `*.test.ts` and `*.test.tsx`                      |
| `toolingPreset` | the preset packages in `packages/tooling` | plain Node, explicit `vitest` imports, no decorators, no coverage gate                   |

A member with `.int.test.ts` files (Testcontainers Postgres through `usePostgres()`, so Docker) adds
`vitest.int.config.ts` and the script `"test:int": "vitest run --config vitest.int.config.ts"`:

```ts
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
```

`intTier` keeps the member's preset, aliases and generated setup and replaces `include` with `INT_TESTS`:
`src/**/__tests__/**/*.int.test.{ts,tsx}` and gen's `.stackra/tests/**/*.int.test.ts` (the tenant-isolation test).
Files run one after another, one container each. CI runs the tier in the Quality Gate (`pnpm test:int`).

A member with `.contract.test.ts` files (a declared contract checked against its agreed shape, such as an OpenAPI
document against `oasdiff`) runs them in the contract tier: gen writes `.stackra/vitest.contract.config.ts`, which wraps
the generated config in `contractTier` from `@stackra/vitest-config/contract` the same way, and the member's script is
`"test:contract": "stackra test --tier contract"` (or `vitest run --config .stackra/vitest.contract.config.ts`).
`contractTier` replaces `include` with `CONTRACT_TESTS`: `src/**/__tests__/**/*.contract.test.{ts,tsx}` and gen's
`.stackra/tests/**/*.contract.test.ts`; files keep running in parallel. `pnpm test:contract` runs every member's tier,
then `stackra contract`, the `oasdiff` check of every member's HTTP contract (ADR 0182 decision 4).

`passWithNoTests` is off on purpose: a package with no tests fails `pnpm test` until it has one.

## The worker tier (ADR 0542)

A member with `.worker.test.ts` files gets `.stackra/vitest.worker.config.ts` from gen (`workerTier` from `./worker`),
run by `stackra test --tier worker` (turbo `test:worker`). The tests drive real workerd through Miniflare from Node,
one file after another in forks; `@cloudflare/vitest-pool-workers` is not used while its peer range is Vitest 4.
Miniflare is loaded at run time from the member, or from the member's `wrangler` (a `catalog:deploy` dev dependency of
every Workers member), so the workerd binary is the one wrangler locks and this package adds no dependency.

```ts
import { workerHarnessFromBuild, workerTestDatabase } from "@stackra/vitest-config/worker";

const database = workerTestDatabase(); // STACKRA_WORKER_TEST_DATABASE_URL / _POOLED_URL, else TESTBED_POSTGRES_HOST
const worker = await workerHarnessFromBuild({ root: process.cwd(), database: database?.pooled });
await worker.fetch("/readyz"); // a standard Response
await worker.scheduled("* * * * *"); // { outcome: "ok", noRetry: false }
await worker.queue("default", [{ body: { id: 1 } }]); // what the queue handler acked and retried
await worker.dispose();
```

`workerHarnessFromBuild` bundles with the member's wrangler on the id-free build config
`stackra runway workers:export` writes and reads every binding from it and gen's facts; `startWorkerHarness` takes the
options directly (script, compatibility date and flags, bindings, Hyperdrive URLs, queue producers and consumers,
Durable Objects, KV and R2, and Secrets Store bindings: `secretsStoreSecrets: { ROOT: { storeId, secretName, value } }`
writes a test's own value into Miniflare's local store before the first request, and a binding with no `value` reads
as an unset secret). Point the pooled URL at a pgbouncer in transaction mode: it stands in for Hyperdrive, so a
setting that leaks across transactions fails the test.

