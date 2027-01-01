# @stackra/vitest-config

## 0.39.0

No changes in this release.

## 0.38.0

No changes in this release.

## 0.37.1

No changes in this release.

## 0.37.0

### Patch Changes

- 171baae: `startWorkerHarness` takes Secrets Store bindings (`secretsStoreSecrets`, binding name to `{ storeId, secretName,
  value }`): Miniflare's local store holds a test's own value, written before the first request, and a binding with no
  value reads as an unset secret (STA-3671).

## 0.36.1

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

### Minor Changes

- acb536d: `withCoverage` now gives each member its ADR 0182 coverage floor: 80% lines and functions and 70% branches for every
  member, and 90/90/80 for the packages in the new `STRICT_COVERAGE_PACKAGES` (every `packages/security` package, plus
  actions, outbox, workflow, versioning and validation). It reads the member's name from the `package.json` in the
  config's `root`, or in the working directory a `test:coverage` script runs in. The `./coverage` entry also exports
  `STRICT_COVERAGE_THRESHOLDS` and `coverageThresholdsFor(name)`. A member's documented override still wins.
  
  `CoverageOverrides.thresholds` now takes any number: it was typed as the frozen floor's literal values, so a member
  could not write the lowered threshold the change policy allows.
- bc454f8: The load tier of ADR 0182 (decisions 1 and 4). A `<subject>.load.test.ts` in a package or service serves its subject in
  its own process and drives it with k6, then checks what the subject did with the load and keeps the numbers.
  
  - `@stackra/testing/node` (new entry): `serveLoadTarget` (a loopback HTTP target whose `POST /scenarios/<name>` runs one
    unit of a scenario and times it server-side), `runK6` (one `k6 run` of a built-in script, answering the summary and the
    crossed thresholds), `soakLoad` (an arrival-rate load that `STACKRA_LOAD_RATE` and `STACKRA_LOAD_DURATION` stretch
    into a soak), `k6Binary` (`STACKRA_K6`, else `k6` on `PATH`; a load test skips without one), `writeLoadReport`
    (`<STACKRA_LOAD_REPORT_DIR>/<name>.json`) and the latency helpers.
  - `@stackra/vitest-config/load` (new entry): `loadTier`, which narrows a member's config to the `.load.test.ts` files,
    one file and one test at a time, no retry, a two-hour timeout.
  - `@stackra/gen` writes `.stackra/vitest.load.config.ts` for a member with a `.load.test.ts`.
  - `@stackra/cli`: `stackra test --tier load` runs it in a member; at the workspace root it runs `turbo run test:load --concurrency=1`, so two members' soaks never share the box.
  - `@stackra/actions`, `@stackra/queue` and `@stackra/outbox` gain a `test:load` script and their first soaks: the action
    pipeline, the queue (four workers on Postgres) and the outbox relay (two relays on one lock, on Postgres), each
    checking every unit of work ran exactly once inside its ceilings, plus a backlog-drain test for the queue and the
    relay that measures their ceiling.
  
  The weekly `load.yml` workflow runs the tier with a ten-minute soak per file and uploads the reports; the capacity
  runbook records the measured numbers.
- 8e0fd54: Cloudflare Workers is a Runway destination for generated Stackra services (ADR 0542, STA-3397). A
  `targets.cloudflare-workers` member with a `service` block ships under `services` and keeps no hand-written
  `wrangler.jsonc`: `renderWorkerBindings` and `renderWorkerServiceConfig` render its Hyperdrive, queue producers and
  consumers (limits for all queues, then per queue, with dead letter queues, each name prefixed with the environment by
  `queueNamePrefixOf` so staging and production never share a queue), R2, KV, Durable Objects with one migration
  per class, Cron Triggers, Secrets Store, version metadata and placement from gen's facts and its settings, ids read from
  the deploy job's environment by env var name. `workerServiceSteps` plans the export and the Postgres migrations over the
  direct database URL before the upload. The Workers provider exports the build through gen (injected by the CLI),
  migrates, uploads with the rendered config, names the Worker in every wrangler command, smokes the service's `/healthz`
  and `/readyz` on its Custom Domains when it lists no smoke of its own, moves its triggers with `wrangler triggers deploy`,
  and reads the live Durable Object classes and migration tag so a deploy whose classes are all live keeps the staged
  rollout. Worker settings gain `placement`, `logpush` and `tailConsumers`; the hosting preset `cloudflare` sends services
  and web apps to Workers; `SERVICE_TARGETS` includes `cloudflare-workers` for its service members; `secretSyncPlan` gives
  those services the writer `cloudflare-workers`. The CLI adds `stackra create --target workers`,
  `stackra runway workers:export`, the `worker` test tier (`stackra test --tier worker`) and the Workers build of a service
  (`wrangler deploy --dry-run` on the exported config); the consumer gate gains a `test:worker` step and a
  `scaffold-workers` product, and the testbed a `workers` preset. `@stackra/vitest-config/worker` adds `workerTier`,
  `startWorkerHarness`, `workerHarnessFromBuild` and `workerTestDatabase` (Miniflare from the member's wrangler); gen writes
  `.stackra/vitest.worker.config.ts` for a member with a `.worker.test.ts` and a worker smoke test for a service sent to
  Workers, and the unit tier leaves `.worker.test.ts` files out. `@stackra/infra-cloudflare/node` adds
  `workerServiceResources` (queues, dead letter queues and the Hyperdrive configuration from the same facts). Nothing
  changes for a service no environment sends to Workers.

### Patch Changes

- f8dea3a: `@stackra/vitest-config` pins `@vitest/coverage-v8` at 5.0.5, the version of the `vitest` it pins beside it. It shipped 5.0.3 next to 5.0.5, and vitest peers the coverage package at exactly its own version, so a consumer resolved two copies of vitest and `describe` from `@stackra/testing` threw "Cannot read properties of undefined (reading 'config')". `stackra validate --repository` now has a `vitest-pair` rule that refuses a catalog pinning the two at different versions.
- 7bd3f65: Fail loudly where a Workers service would run on the wrong driver (ADR 0542 decision 5, STA-3397).
  
  `@stackra/gen`: the Workers wiring refuses the run with `worker_driver_not_loadable`, naming the port and the driver,
  when a port's production driver is one a Worker cannot load: the engine's default for it (a follow-the-system or
  forced driver), its only driver, the driver Runway's config selects for a Workers environment, a choice the engine
  leaves open that the Workers filter would narrow to one driver (a `memory` store in production), or a port the engine
  binds and the Worker cannot. Before this the Workers wiring kept whatever driver was left, or left the port unbound,
  without a word. `emitWorkerFiles` answers `{ files, errors }`, and `generateMember` writes nothing when it refuses.
  
  `@stackra/vitest-config`: `startWorkerHarness` starts the Worker with Miniflare 5's options, the version wrangler
  4.148 locks: one `workers` entry whose `config` holds the module manifest, typed `env` bindings, the Durable Object
  `exports` on SQLite storage and the queue consumer `triggers`.

## 0.34.0

### Minor Changes

- 9636a29: A member's `vitest.config.ts` now loads before `stackra gen` has run. The new `@stackra/vitest-config/generated` entry
  exports `loadGeneratedConfig(url)`: it returns gen's `.stackra/vitest.config.ts` when it exists, and otherwise the
  decorators preset rooted at the member with the unit tier and no generated setup, with one warning that names
  `pnpm gen`. Every authored member config in this repository uses it instead of a static
  `import generated from "./.stackra/vitest.config"`, which failed on a fresh clone and in the VS Code Vitest extension.
  
  `stackra gen` keeps an authored root `vitest.config.ts` written this way, and its `shim_authored` refusal for Vitest
  now names `loadGeneratedConfig` in its fix.

### Patch Changes

- 49900b1: The contract test tier of ADR 0182 (STA-2837). `@stackra/vitest-config/contract` exports `contractTier` and
  `CONTRACT_TESTS`, and the service and library presets leave `CONTRACT_TESTS` out of their unit, react and native
  projects; gen writes `.stackra/vitest.contract.config.ts` for a member with a `.contract.test.ts`, and
  `stackra test --tier contract` runs it (`turbo run test:contract` at the root). `stackra contract [--base <ref>]` runs
  `oasdiff breaking` on every member's OpenAPI projection (a deleted member's every operation is a break) of its `stackra.manifest.json` against the merge base with
  `origin/main`, inlining mounted packages' shapes, and fails on each error-level break that
  `tools/contract/accepted-breaks.yaml` does not excuse. Install the binary with `mise install github:oasdiff/oasdiff@1.40.0`.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.

## 0.33.1

No changes in this release.

## 0.33.0

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.4

No changes in this release.

## 0.14.3

No changes in this release.

## 0.14.2

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.1

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.1

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

### Minor Changes

- e070131: The base preset now sets `pool: "forks"`, `maxWorkers` at half the CPUs (override with `STACKRA_TEST_MAX_WORKERS`), `testTimeout` 30 s and `hookTimeout` 60 s, so PGlite-backed service tests stop timing out at 5 s on a busy machine (STA-1685).

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.

## 0.2.0

### Minor Changes

- 1a9259b: The integration tier runs (STA-1570). `@stackra/vitest-config/int` adds `intTier(config)` and `INT_TESTS`
  (`src/**/__tests__/**/*.int.test.{ts,tsx}` and gen's `.stackra/tests/**/*.int.test.ts`); `servicePreset`'s `int`
  project uses the same globs. The members with `.int.test.ts` files gain `vitest.int.config.ts` and a `test:int` script,
  which the new turbo task `test:int` and the Quality Gate run on a Testcontainers Postgres.

## 0.1.0

### Minor Changes

- e344058: Add the role presets `appPreset`, `libraryPreset`, `mobilePreset`, `servicePreset` and `toolingPreset` that generated
  `.stackra/vitest.config.ts` files import, and point `.` at the index that exports them with `stackraVitest`.
  `./preset`, `./preset-decorators`, `./preset-react` and `./coverage` stay.

### Patch Changes

- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- 4bf756f: Preset sources move into each package's `src/`. The public export specifiers are unchanged
  (`@stackra/typescript-config/node`, `@stackra/vitest-config/coverage`, …). An oxlint consumer that extends a preset by
  file path now points at `@stackra/oxlint-config/src/<preset>.jsonc`.
- 6817794: The vitest, tsdown and commitlint presets now ship built JavaScript with `.d.ts` types in `dist`, so a project that
  installs them can load them: Node strips no types under `node_modules`. The export specifiers are unchanged
  (`@stackra/vitest-config/preset`, `@stackra/tsdown-config`, …); inside this repository they still read `src` through
  the `@stackra/source` condition.

Written by Changesets on release; never edited by hand.
