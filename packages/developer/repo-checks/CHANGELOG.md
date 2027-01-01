# @stackra/repo-checks

## 0.39.0

No changes in this release.

## 0.38.0

### Patch Changes

- 9e9d8eb: Replace the retired `mintlify` Runway docs target with `fumadocs` (ADR 0514) and add a dedicated `static-site` target for prerendered and static asset exports (ADR 0284).
  
  - **New `static-site` target & `DeployKind.Static`**: adds `targets["static-site"]` (`STATIC_SITE_SETTINGS_SCHEMA`), `renderStaticSiteWranglerConfig`, and `StaticSiteProviderDriver` supporting `build`, `outputDir`, `notFound` (`404-page` | `single-page-application` | `none`), `htmlHandling`, `domain`, `routes`, `deployOn` (`pull-request` | `merge-to-main` | `promote`), `checks`, single-site or multi-`members`, and Cloudflare Workers static assets (default) or Cloudflare Pages (`provider: "cloudflare-pages"`).
  - **`fumadocs` replaces `mintlify`**: removes `targets.mintlify`, `MintlifyProviderDriver`, and `mintlifyProjectDir`, replacing them with `targets.fumadocs` (`FUMADOCS_SETTINGS_SCHEMA`), `FumadocsProviderDriver` (delegating to `StaticSiteProviderDriver` with Fumadocs defaults), and `fumadocsProjectDir`.
  - **Breaking-change note (pre-1.0)**: removing `targets.mintlify` and `MintlifyProviderDriver` is a breaking schema/API removal (previously deprecated with a one-release notice); under Stackra's `0.x` fixed version group (`@stackra/*`), this ships as a `minor` bump (`0.37.1` -> `0.38.0`). If Stackra's release policy treats breaking removals as `major`, adjust this changeset to `major`.

## 0.37.1

No changes in this release.

## 0.37.0

### Minor Changes

- 12192e7: One way to say "this value runs in dev and test only" (ADR 0541, amendment of 2026-12-09; STA-3944).
  `@stackra/config` adds `refuseDevOnly(key, fields)`, a zod `superRefine` callback, and `RUNNING_ENVIRONMENT_SCHEMA`,
  the `environment` field it reads. In `preview`, `staging` and `production` a named field still on `memory` (or on the
  values it lists, such as `ephemeral`) fails `buildConfig`, and so boot, with `ConfigInvalidError` naming the field,
  what the value loses and the runway key to set. `@stackra/repo-checks` adds the `dev-only-defaults` rule
  (`checkDevOnlyDefaults`, run by `pnpm validate`): a `memory` or `ephemeral` zod default must be named in a
  `refuseDevOnly` call or listed in `DEV_ONLY_DEFAULTS_ALLOWED` with a reason; `DEV_ONLY_DEFAULTS_BASELINE` is the ratchet
  of open gaps. The existing refusals of the actions, IAM, identity, tenancy and settings stores and the media scanner
  now use the helper. Nothing they refuse changes; the message now reads `the memory driver keeps …` instead of
  `the memory store keeps …`.
- e8c0bf2: A driver a Cloudflare Worker may load now has its whole import closure checked (ADR 0542 amendment of 2026-12-09, STA-3921). The new `worker-driver-closure` rule runs in `stackra validate --repository`, so in `pnpm validate`. It reads every driver from the committed manifests. For each driver gen's Workers wiring keeps, it walks the static imports inside the workspace: relative imports, `#...` imports and `@stackra/*` packages. It fails on any `node:` module outside `WORKER_NODE_BUILTINS`, and on any package of the new `WORKER_NODE_ONLY_PACKAGES` (`pg`, `ioredis`, `sharp`, ...), and it prints the import chain. Before, only gen's `nodejs_compat` flag kept these drivers working, and a later Node-only import would have failed only at run time.
  
  `WORKER_NODE_BUILTINS` is now the one `nodejs_compat` allow-list, linked to Cloudflare's Node.js compatibility page. It gains `node:timers/promises`. `workerDriverClosure` returns a row per driver: port, driver, runtimes, whether a Worker may load it, and whether its closure is clean, with each violation's chain. `stackra validate --repository --json` reports the rows as `workerDrivers`. `runtimeImportsOf` and `checkWorkerDriverClosure` are exported too. The `DriverOptions.runtimes` docs and the gen README name the check.
- 607d63b: Every runtime refusal code is in the error-code catalogue (STA-3950). The error-code reference has a Runtime section with a row, a cause and a fix for the code of every `Refusal` subclass under `packages/` (292 codes, grouped by kind), and gen's `ERROR_CODES` carries them with the new tool `runtime`, so `stackra explain payment_unknown` and the MCP's `explain` tool answer for them. `@stackra/repo-checks` adds the `refusal-catalogue` rule (`refusalCatalogueFindings`), which `stackra validate --repository` runs: a refusal with no row, or a row with no refusal, is a finding.
- b4266e3: A service member's own `environments.<env>.destinations.services` is now checked and followed (ADR 0542 decision 2,
  STA-3559). `runway validate` and `stackra validate --repository` refuse a name that is not a service destination with
  a driver (`checkServiceDestinations`; a misspelt `cloudfare-workers` used to make gen write nothing and the deploy skip
  the service, silently), and refuse a `cloudflare-workers` line whose service the root's
  `targets.cloudflare-workers.members` does not list by key or path, since no deploy would ship it. An own `compose` line
  is a warning, as the root's is (`plannedServiceDestinations`). The secret sync follows the member's own destination
  too: a service a member sends to Workers hands its secret names to the Workers provider while the root still sends the
  rest to Encore, and the generated gateway's names stay with the services that make the Encore app.

### Patch Changes

- 11ecbb1: A mobile build now fails before it goes to Apple when a linked native module lacks its iOS purpose string (STA-3692).
  Apple scans the binary at upload and refuses a build that links a protected API without one (ITMS-90683), even when the
  app never asks for the permission: `expo-file-system` links the photo library, for example.
  
  - `@stackra/runway/node` exports `checkPurposeStrings({ modules, expo, locales })`. It reads the Info.plist keys each
    linked module needs (`LINKED_PURPOSE_STRINGS`). It finds the strings in `ios.infoPlist` and in the config plugins'
    options (`purposeStringsOf`; an option set to `false` removes its key). It requires a translation in every locale
    file `expo.locales` names. Each finding names the key, the module and, for a translation, the locale.
  - `runMobileJob` runs the check on the template checkout before it writes or builds anything. It checks the
    modules the binary links (`linkedNativeModules`: the template's dependencies with the modules they bring in, so
    `expo` alone still counts `expo-file-system` through `BUNDLED_NATIVE_MODULES`), less the modules the disabled
    capability flags leave out, and refuses with a `RunwayInvalidError` per missing string.
  - `@stackra/repo-checks`: `json-configs` allows an app's `locales/<locale>.json`, the strict JSON Expo reads for
    translated Info.plist strings.
  - The Stackra mobile app ships a string for every permission its modules link, in English and Arabic
    (`locales/ar.json`). Its README explains how to add a module with its purpose strings.
- 9ae2cfa: Security fix: the inbox no longer runs a received event as the platform actor (STA-3981). An event whose stored actor fails the bound `ScopeOwnership` check used to be logged as `outbox.actor_downgraded` and run as `ActorKind.System` in the envelope's claimed scope, where `CallIsolation` gives it that scope's tenant and the policy allows every permission, so a forged or buggy envelope's listeners ran as the most privileged actor of the claimed tenant. `InboxService.receive` now throws `ActorMismatchError` (`actor_mismatch`, forbidden, never retried) before it claims the id, so no listener runs and nothing is recorded; it logs `outbox.inbox_actor_mismatch` by event id and type, counts `outbox.inbox.actor_mismatch` when a `Metrics` port is bound, and the transport dead-letters the delivery (the cross-app inbox answers 403). An envelope with no actor now runs as the no-grants `ActorKind.Anonymous` principal instead of the platform actor, so a listener that needs platform power on an event must get it from the producer's own job actor. The `outbox.actor_downgraded` log event is gone. A new `system-actor-fallback` check in `stackra validate` fails a platform actor made as a fallback in `packages/runtime/*` source unless `SYSTEM_ACTOR_ALLOWED` names the file with its reason. ADR 0495 carries the amendment. Binding the envelope's scope and actor to its verified producer is STA-3982.
- 1ff0cb6: A deployed environment now refuses every dev-only config default that keeps state in one process (ADR 0541, amendment
  of 2026-12-09; STA-3944). Each config below gains an `environment` field read from `STACKRA_ENVIRONMENT` only, and
  `refuseDevOnly` fails boot in `preview`, `staging` and `production` with `ConfigInvalidError` naming the field, what
  the value loses and the runway key to set; `dev` and `test` keep every default.
  
  - `tenancy.tenant_keys`: `driver` `ephemeral` or `memory` (set `secret` or `kms`) and `store` `memory` (set
    `postgres`). Data sealed under a per-process key was unreadable after a restart (ADR 0541 decision 7.2).
  - `tenancy.custom_hostnames.driver` `memory` (set `cloudflare`).
  - `app.edge.nonces` `memory` (set `cache`, over a shared cache).
  - `cache.driver` `memory` (set `valkey`, `postgres`, `durable_object` or `encore`).
  - `queue.broker.driver` `memory` (set `valkey`, `topic` or `cloudflare_queues`).
  - `realtime.driver` `memory` (set `sse`, `websocket` or `durable_object`).
  - `filesystem.disk` `memory` (set `s3`, `gcs`, `r2`, `local` or `encore_bucket`).
  - `media.uploader` `memory` (set `http` or `tus`).
  - `notifications.driver` `memory` (set `notifications`).
  - `identity.approvalChallenges` `memory` (set the records driver your product registers).
  
  `@stackra/runway`'s `WORKERS_PACKAGE_PRESETS` gains `@stackra/realtime` (`realtime.driver: durable_object`), so
  `stackra create --target workers` writes it for a service that installs the package. `@stackra/repo-checks`'
  `DEV_ONLY_DEFAULTS_BASELINE` shrinks to `SignerConfig.driver`. The 0.37 upgrade note lists each value to set.
  
  `@stackra/gen` writes a host override of a package configuration as `Base<X>$.safeExtend({...})` instead of
  `.extend({...})`: zod refuses to overwrite a key of a refined object with `extend`, and a package schema now refines
  its object to refuse dev-only values; `safeExtend` keeps the refusal.
- f67e722: A new `gen-workspace-outputs` repository rule: every member output of the turbo `gen` task must also be an output of the root `//#gen:workspace` task, under `{apps,services,workers}/*/`. A member that only the root task generates lost its `stackra-encore/` tree on a turbo cache hit while its generated wiring suite kept importing it, so knip failed on a clean checkout (STA-4012). A repository with no `//#gen:workspace` task gets no finding.
- 7fd114b: Record the review of `identity.waitlist_entry.join@1` (STA-3546) in `REVIEWED_ANONYMOUS_SURFACES`: the anonymous
  sign-up waitlist join runs only while `identity.signup.mode` is `waitlist`, answers the same receipt for a new, a
  waiting and an admitted email, never logs or returns the email, and is limited to 5 calls a minute.
- cbc58a2: Add `@stackra/requirements`, the Requirements Center (STA-3735, ADR 0545 owner answer 3). The requirement catalogue is data: a base store pack in English and Arabic, market overlays, and dashboard settings. The package tracks each scope's progress per requirement (not started, in progress, waiting on store, done) with an append-only audit trail. It adds the start, attest, mark-waiting, complete, check and contact-support actions, the checklist, history and staff stuck-queue queries, and automatic checks behind store connection and listing ports that fail closed. It also adds a support-desk port, the Notify reminder event with its daily job, and the publishing gate `requirementsGateOf` for runway's mobile job. `@stackra/repo-checks` lets its catalogue packs stay `.json`, because they are JSON-module imports.
- 92c12b9: Add `stackra/mobile@0`, Stackra's own mobile shell line (STA-3661): an MIT Expo and HeroUI Native app that any Stackra
  app, an outside customer's included, names in a root `runway.yaml` mobile entry (`template: stackra/mobile@0`) with no
  Figentra licence or access. It follows Runway's template-line contract (`app.json` with no app identity of its own,
  `capabilities.json` with `camera`, `location`, `notifications`, `biometrics` and `photos`, `eas.json` naming the Play
  key file the store workflow writes, and `src/products/product-modules.ts`), so `stackra build --product` and the
  store workflow build and submit it as they do `os/mobile@3`, which is unchanged. Product packages add screens from
  their `./native` entry with `register(shell)` (types from `@stackra/stackra-mobile/shell`); the shell's own words are
  English and Arabic, laid out right to left for Arabic, with every iOS permission prompt worded in Arabic too
  (`locales/ar.json`), and it runs in Expo Go.
  `@stackra/repo-checks` keeps a shell line's `capabilities.json` and an app's or line's Expo `locales/*.json` as strict
  JSON, as it does an app's `capabilities.json`.

## 0.36.1

No changes in this release.

## 0.36.0

### Patch Changes

- cbe17ea: The code `stackra new` scaffolds now passes the created app's own `stackra check` (R3 and R7 of the 0.34.0 CLI test
  matrix, STA-3462).
  
  - `new package` states the app's licence (the root `package.json` `license` that `stackra create --license` wrote) and
    copies the root LICENSE only when the app has one; a package with `--entries` or `--data` does the same, where it
    used to fail on a missing LICENSE. The `member-files` structure rule no longer asks for a LICENSE from an UNLICENSED
    member of a product repository whose root has none.
  - The field docs of scaffolded models, views, inputs and column comments name their owner ("The title of the
    order."), the get query's output and the `--data` example module carry purpose sentences, so `doc-standard` passes.
  - `new migration` adds its fields to the model's view as well as the model, so the actions and queries scaffolded
    after it type-check (TS2353 on `dueAt` before).
  - The module test `new service` writes asserts that the module booted, which holds with feature modules too; it
    failed for a `--data` service and after `new module`.
  - `new migration --table` refuses a table that no migration of the module creates, with the step to create it,
    instead of writing an ALTER that failed every later migration replay.

## 0.35.0

### Minor Changes

- b219753: `stackra check` holds the ADR index, the number register and buyer-facing ADR citations to the ADR pages (STA-2851). The config phase gains two rules. `adr-index` reports an ADR page with no row in `apps/docs/src/docs/adr/index.mdx`, a row with no page, a second row, a row linking another page, a row whose status differs from the page's description (including the superseding number), a page whose description opens with no status, and, when `apps/docs/adr/numbers.yaml` exists, a register status that differs from the page, a `reserved` or `external` entry that has a page, any other entry without one, or a status outside the vocabulary (the register gains `external`, for a number another product took). `customer-adr-links` reports a link on a customer page (`apps/docs/src/docs/customers/`) to a superseded or rejected ADR, or to no ADR page. A repository without ADR pages is not checked. New exports from `@stackra/repo-checks/node`: `checkAdrIndex`, `checkCustomerAdrLinks`, `adrStatusOf`, `descriptionOf`, `ADR_PAGE_PATH`, `ADR_INDEX_PATH`, and the types `AdrStatus` and `TextFile`.
- 9648943: The migration DSL now drops and renames through expand and contract steps, so zero-downtime removals no longer need raw `schema.sql` (STA-1406, ADR 0159 decision 3). `t.dropColumn(column, { after, type })`, `t.finishRenameColumn(from, to, { after, type })`, `schema.finishRename(from, to, { after })` and `schema.drop(table, { after })` are contract steps: each opens its transaction with a release gate that refuses the migration while the migration named in `after` was applied under the release this run applies, or while the run of another release that finished last does not hold `after`, and `after` becomes one of the migration's edges, so gen orders the two and refuses an unknown id. `stackra db migrate --release <id>` (else `STACKRA_RELEASE`, else the checkout's commit) names the deploy's release, records it on each `schema_migrations_history` row (new `release_id` column) and, outside dev, preview and test, sets `stackra.migrate_from_version` and `stackra.migrate_release`; a retried deploy of the same release and a run naming no release are refused, and so is every later release while the run of another release that finished last does not hold `after`, which covers a failed deploy (each named forward-only run that applies every pending file records its release and when it finished in the new `schema_migrations_releases` table, so a failed deploy never counts as serving) and a rollback (an older release finishing a run again holds the step until a release holding `after` finishes last). "Finished" means the migrate run completed, so the pipeline runs `stackra db migrate` right before it rolls the release out. A run that would apply `after` and the contract step together is refused before any change, and a forward-only run naming no release is refused before any change on a database that already has applied migrations only while a pending file holds a contract step, with a message that says to pass `--release <version or commit>` or set `STACKRA_RELEASE`; plain additive files apply with no release named as before; the gate passes on a fresh database and wherever Encore's runner or a test applies the files. The data gate and every backfill batch run with `row_security` off, so a role that row-level security would filter, or one without SELECT on the table, fails with a refusal naming both causes instead of counting no rows. `t.renameColumn(from, to, { type })` adds the new, nullable column (no default, generation or NOT NULL) with a `trg_<table>_<from>_<to>` trigger that keeps both names equal on every write, and `schema.rename(from, to)` renames a table and leaves a `security_invoker` view under the old name, so the release before the rename keeps reading and writing. `t.check(name, expression)` adds `ck_<table>_<name>` (`NOT VALID` plus a validation step on an existing table), `t.exclude(name, elements, options)` adds an `ex_<table>_<name>` exclusion constraint to a new table, `t.timeRange(name)` is a `tstzrange` column, and `t.dropIndex` and `t.dropCheck` drop what an earlier migration built, each with a dev inverse.
  
  The new `Backfill` kind (`database/backfills/<name>.backfill.ts`) is the data half of a contract step: `Backfill({ key, table, pending, set?, by?, batch?, pause? })` runs in keyset batches through `runBackfill(type, session)` or `backfill(type, { maxBatches })` from `./node`, moving its cursor in each batch's transaction, pausing between batches, and keeping its progress in the new `database.backfill_runs` ledger (migration `database.0009_create_backfill_runs`), so a queue job runs a slice and queues itself again until it is finished. `pending` and `set` are one-line SQL fragments of the declaration (no `;`, `?` or `$$`), composed into the batch statements once when the class is declared; every value a run handles (the key, the cursor, the batch's keys and size, an error's code) is a bind parameter: a `BackfillSession` runs `query(sql, params)` with `?` placeholders (an array fills an `in (?)` list, as MikroORM's `execute(sql, params)` does), and `apply(batch)` writes through `batch.execute(sql, params)`, with `batch.where` (`"id" in (?)`) and `batch.params` (`[keys]`) selecting the batch's rows. `schema.requireBackfill(key, { table, pending })` refuses a contract step while any row is still pending. Gen, the `base-matches-suffix` lint table and the module-group check know the `backfill` kind.

### Patch Changes

- 7ebd2cf: A service's compiled migrations are committed, and an Encore deploy applies exactly the committed SQL (STA-2788). `stackra gen` still writes `.stackra/migrations/*.sql` and the Encore copy in `stackra-encore/<member>/migrations/`, but both are now committed output, like `stackra.manifest.json`: `stackra gen --check` fails on a changed, missing or leftover file, a write run removes leftovers in both folders, and a manifests pass no longer deletes them. Runway's Encore Cloud deploy ships those files as the source commit holds them and refuses a working tree whose gen wrote different, extra or missing SQL, so the SQL a pull request shows (and Squawk lints) is the SQL Encore runs. `stackra db migrate` holds a release to the same rule: on preview, staging and production, inside a git checkout whose `.stackra/migrations` differs from the commit (a changed, staged, deleted, untracked or ignored `.sql` file), it refuses with exit 1 before it connects; dev and test apply the stream as gen wrote it, and outside a checkout the shipped stream applies. To adopt: stop ignoring `**/.stackra/migrations/` and `**/stackra-encore/*/migrations/` in `.gitignore` (see Stackra's own), run `stackra gen` in every service and commit the compiled migrations before the next deploy; until then the deploy refuses.
  
  A package with migrations of its own also commits and ships their compiled SQL, `src/node/database/compiled-migrations/<module>_<NNNN>_<stem>[_<step>].{up,down}.sql`, each step byte for byte as a host service's stream holds it, checked by `stackra gen --check` the same way. A host's gen refuses a declared package installed from a registry whose shipped SQL differs from what its migrations compile to in the host (`migration_package_drift`), so the SQL a host applies is the SQL the package committed and Squawk linted; a package that ships no such folder (an earlier version) is compiled as before.
  
  `stackra validate --repository` accepts `tools/scripts/squawk-baseline.jsonc` as JSONC (`MUST_STAY_JSONC`): its reader, the Quality Gate's dependency-free `squawk-baseline.mjs`, has no YAML parser.
- e8a6e11: `stackra validate --repository` accepts `tools/release/registry-actions.json` as strict JSON (`MUST_STAY_JSON`): the
  release workflow's registry maintenance (STA-2863) reads it with `JSON.parse` in a script that has no dependencies and
  runs before any install, so the file can hold neither YAML nor comments.
- f8dea3a: `@stackra/vitest-config` pins `@vitest/coverage-v8` at 5.0.5, the version of the `vitest` it pins beside it. It shipped 5.0.3 next to 5.0.5, and vitest peers the coverage package at exactly its own version, so a consumer resolved two copies of vitest and `describe` from `@stackra/testing` threw "Cannot read properties of undefined (reading 'config')". `stackra validate --repository` now has a `vitest-pair` rule that refuses a catalog pinning the two at different versions.
- 8e0fd54: Fill the Workers service runtime and gen's Workers emitters (ADR 0542, STA-3397, lane router).
  
  `@stackra/app/worker`: `createWorkerService` boots once per isolate from the first invocation's bindings (Secrets Store
  refs through `resolveWorkerEnv`, the running environment read fail-closed through `WORKER_PLATFORM`, Runway's values of
  that environment), opens a request container and the invocation scopes per invocation, answers the version route and
  the probes, runs the request guards before a WebSocket upgrade hook, and serves the route table through
  `answerWorkerCall`, the Fetch form of the engine adapter over the same `serveGuardedCall`; `matchWorkerRoute` ranks a
  literal segment over a parameter over a trailing wildcard; unrouted paths answer 404 or 405 with the ADR 0140
  envelope; queue batches retry on a throw or an unknown queue; a failing Cron Trigger is reported and rethrown;
  readiness runs its indicators inside the invocation scopes; after every invocation the buffering telemetry drivers
  (`Tracer`, `Metrics`, `ErrorReporter` with `flush()`) are flushed through `ctx.waitUntil`. New:
  `WORKER_PLATFORM`, `WorkerHandlerMissingError`, `WorkerSecretMissingError`, `WorkerServiceOptions.runway`.
  `runningEnvironment` answers the environment a Worker settled at boot; the engine target reads `process.env` as before.
  
  `@stackra/gen`: `emitWorkerFiles` writes the Workers wiring (`emitWiring(ir, "worker")`, only the candidates
  `isWorkerLoadable` keeps), the Workers boot (`emitWorkerBoot`), the route table, the facts and the entry for a service an
  environment sends to `cloudflare-workers` (`readWorkerTarget` sets `MemberIR.workers`, with the queue name prefix of the
  member's Workers settings, so each queue handler is keyed by the name Runway deploys); the manifest records a driver's
  `runtimes`; `workerDurableObjectsOf`, `workerConfigValues`, `workerResourceBindingsOf`, `WORKER_RESOURCE_BINDINGS` and
  `WORKER_TARGET_DEFAULTS` read the selections from Runway's values. A service with no Workers environment gets exactly
  the files it got before.
  
  `@stackra/actions`, `@stackra/tenancy`, `@stackra/scope`: `AsyncContextStorageDriver`, `CallIsolationDriver` and
  `PostgresScopeTreeDriver` declare `runtimes: ["node", "worker"]`, so a Workers service keeps them.
  
  `@stackra/repo-checks`: the `worker-imports` rule (`checkWorkerImports`, `WORKER_NODE_BUILTINS`) keeps every
  `src/worker/` file off Node-only modules and `./node` entries.

## 0.34.0

### Minor Changes

- 5421db6: An existing Encore app keeps its applied migration history (ADR 0159 amendment of 2026-11-30, STA-2936). A service module may hold the raw-SQL files its databases already applied, unchanged, in `src/modules/<key>/database/applied/` (`<version>_<name>.up.sql`, with a `.down.sql` beside it when there is one). `stackra gen` writes them byte for byte under their own names at the head of `.stackra/migrations` and the Encore copy, never compiles them (so the column-comment and schema rules do not apply, and their tables may stay in `public`), and numbers every compiled step after the highest adopted version, so a database that recorded versions 1 to N applies only N+1 onwards. Each file is locked in the manifest's `migrations` section as `<key>.applied_<name>` by its bytes. New refusals: `migration_adopted_late` (a file added after a compiled migration or a later version was locked), `migration_adopted_twice`, `migration_adopted_layout`, `migration_adopted_name`, `migration_adopted_version_twice`, `migration_adopted_down_orphan` and `migration_adopted_encoding`. `MigrationUnit` gains the optional `adopted` field and `compileMigrations` returns the `adopted` paths.
  
  The validator accepts a product's layout: a service inside a product folder (`services/<product>/<name>`, its runway file read as a service's and its key its own folder in the root runway's placement) and a deployed platform integration under `packages/integrations/<platform>`, which is `tier:app`, whose runway file is read as an app's, and which gen reads as an app when it has no `define*` call. `runwayKindOf` takes the member folders as an optional second argument and `checkRunwayFiles` takes `members`.
- fc459f7: Standard change (ADR 0294, amendment of 2026-11-30): an app's `src/` gains two groups, `functions/` for `.function.ts`
  files (plain functions) and `constants/` for `.constant.ts` files (fixed values). They mirror the module groups of the
  same names. `APP_GROUPS` lists both, so `groupsFor("function")` and `groupsFor("constant")` now name them as app homes
  as well as module homes, and the generated structure page (`stackra structure`) shows the two rows. `helpers/` and `utils/` stay banned. Apps that kept pure
  helpers in `lib/` or `utils/` can move them into `functions/` and `constants/`.
- ba14c68: A shell line under `templates/<name>` is a member (A50, ADR 0441 and 0481 as amended on 2026-12-04): its tier is
  `tier:app`, its name `@stackra/stackra-<name>` (the line `stackra/<name>`), it keeps core's MIT `LICENSE` although
  apps are unlicensed, and its TypeScript is member source for the import rule.
- 83f6a35: `checkEncoreService` accepts Encore's own `"~encore/*": ["./encore.gen/*"]` path beside a service's imports paths
  (`ENCORE_GEN_PATHS`, exported from `./node`), which a service in typed Encore mode needs for its generated
  `~encore/auth` import (STA-2934). Any other extra path is still refused.
- da0ecbc: `engineReferencePin` is the one resolver of the engine version a repository pins: the root package.json's new
  `stackra.engine` key, then `stackra.encore` (still read for this release, deprecated), then the default catalog's
  `encore.dev`, together with the source it came from. `encoreReferenceVersion`, and so `stackra validate --repository`
  and `stackra encore:prepare`, now read the new key, and a root package.json that sets both keys to different
  versions is refused with both values named.
- ba5db6a: `stackra validate --repository` refuses a git submodule nobody declared as public (STA-2918, ADR 0526 decision 4).
  `git clone --recursive` fetches every submodule, so a private one breaks the clone for everyone outside the team. The
  `layout` rule now reads the root `.gitmodules`: each submodule needs its path in package.json
  `stackra.layout.submodules` with the reason anyone can clone it, and an https or relative URL (no ssh, local path or
  user info; a finding masks user info as `***`). A declaration with no submodule behind it is reported as stale.
  `@stackra/repo-checks` exports `checkSubmodules`, `submodulesOf` and the type `Submodule`.
  
  Upgrading: a repository that keeps a public submodule adds
  `"stackra": { "layout": { "submodules": { "<path>": "<why anyone can clone it>" } } }` to its root package.json, or
  removes the submodule.
- 5d0e7b5: One reader decides the environment a process runs as, and only the runtime sets it (STA-2844, ADR 0296 as amended on
  2026-11-26). `@stackra/config` adds `readEnvironment(raw, platform?)`, the closed list `StackraEnvironment` (`dev`,
  `test`, `preview`, `staging`, `production`), `isDeployedEnvironment`, `PlatformEnvironment`, `ENVIRONMENT_VARIABLE` and
  `SAFETY_CRITICAL_VARIABLES`. A configuration field mapped to `STACKRA_ENVIRONMENT` is now runtime-only: a runway
  `config` value or a test's `values` for it fails boot with `ConfigInvalidError`, and a `STACKRA_ENVIRONMENT` outside the
  list (`prod`, a typo) fails boot instead of reading as some environment. `@stackra/app/server` adds
  `providePlatformEnvironment`, and the server `createApp` builds the configuration with the reader's answer: a deployed
  Encore service with no variable runs as its deployed environment instead of `dev`, `dev` or `test` declared on a
  deployment fails boot, and so does a self-hosted image that reports no environment. `@stackra/gen` writes
  `stackra-encore/<member>/environment.ts` for every service that runs `@stackra/app`, imported first by each generated
  Encore file. `runway validate` and `stackra validate --repository` refuse a runway `config` block that sets such a field
  (`checkRuntimeOnlyConfig`, `runtimeOnlyFields`, `runtimeOnlyFieldsOf`).
  
  Upgrading: remove any `environment` value from a runway `config` block or a test's `values` for a configuration mapped to
  `STACKRA_ENVIRONMENT` (`outbox.relay_inbox`, `market_packs`), and set the variable on the runtime instead, or leave it
  unset on Encore Cloud. Regenerate with `stackra gen` so each service gets its `environment.ts`.
  
  Preview needs to be named. A deployed app with `STACKRA_ENVIRONMENT` unset, on a platform that reports its environment, boots as the environment the platform reports. So a preview deployment boots as `preview` only when the platform reports preview or `STACKRA_ENVIRONMENT=preview` is set; otherwise it boots as whatever the platform says.
- 8ca387c: A deployed app no longer keeps Idempotency-Keys or rate-limit buckets in process memory (STA-2798). `StoresConfig`
  gains the field `environment`, mapped to `STACKRA_ENVIRONMENT` and typed as `@stackra/config`'s closed
  `StackraEnvironment` (the one environment reader of STA-2844; unset reads as `dev`, a misspelt name fails boot). Where
  `isDeployedEnvironment` says the app is deployed (`preview`, `staging`, `production`), a `memory` idempotency or
  rate-limit store fails boot with `ConfigInvalidError` naming the field: the memory store forgets every key on a restart,
  so a retried write ran twice, and kept one set of buckets per instance. `dev` and `test` keep the memory default. The
  environment is runtime-only: a runway `config` block or a test's `values` that sets `actions.stores.environment` fails
  boot and `runway validate`, so runway cannot make a deployment read as `dev`.
  
  Before you deploy, set both stores in runway, for example in the root's `defaults.service.config` of each deployed
  environment:
  
  ```yaml
  config:
    actions.stores: { idempotency: postgres, rateLimit: postgres }
  ```
  
  `runway validate` and `stackra validate --repository` report the same thing first: the new `checkActionStores(root,
  service, manifest)` of `@stackra/runway` names each deployed environment of a service, whose committed manifest binds
  `actions.IdempotencyStore` or `actions.RateLimitStore`, that does not select `postgres` or `valkey`.
- 2f6cbc5: New rule `release-notes` in the `config` phase of `stackra check` and `stackra validate --repository` (ADR 0013
  decision 5). An `@stackra/*` release from 0.30.0 on whose changelog entry or pending changeset carries a break mark must
  have its release line's upgrade note at `apps/docs/src/docs/customers/upgrading/<line>.mdx` (`0-<minor>.mdx` before
  1.0.0), with the sections What changes, Pins, Steps, Verify and Roll back; a patch that carries a mark is named in the
  note by its version. A pending mark is held to the version the largest pending bump releases, so the pull request that
  adds it and the version pull request both fail without the note.
  
  New exports from `./node`: `releaseNoteFindings`, `checkReleaseNotes`, `breakingReleases`, `releaseNotePath`,
  `RELEASE_BREAK_PATTERN` (a note that calls itself "non-breaking" carries no mark), `RELEASE_NOTES_FLOOR`,
  `RELEASE_NOTES_FOLDER`, `RELEASE_NOTE_SECTIONS` and the types `BreakingRelease` and `ReleaseSource`. A product
  repository has no `@stackra/*` changelog, so the rule reports nothing there.
- 6680f11: The testbed box agent takes a project's pnpm install flags from `TESTBED_DEFAULTS.installArgs` (core and stackra leave
  out `@figentra/mobile` and `@figentra/playground`, the two Uniwind Pro members) and no longer reads a
  `.testbed/install-args` file from the workspace. The layout check's `neutral` and `stackra` templates no longer allow a
  root `STATE.md` or `.testbed`; a repository that still keeps one declares it in its package.json `stackra.layout.allow`
  (STA-2940).
- aeb5cee: The layout check reads the repository template from `.agents/agents.yaml`'s `template`, and the constitution lives at
  `.agents/constitution.md`. Flow's root config file is never read.
- e04a628: `stackra check` gains the `approval-concurrency` rule: a workflow with a job in the `production` environment (the
  owner's approval, ADR 0468) must not hold a workflow-level concurrency group that does not cancel, because a run
  waiting for the approval holds that group and every later run queues behind it until GitHub cancels it. The approval
  job holds its own group with `cancel-in-progress: true`, and each job that needs it holds its own group with
  `cancel-in-progress: false` (STA-2953).
  
  Compatibility: a repository whose deploy workflow puts a `production` approval job under a workflow-level
  non-cancelling group now gets a finding; move the group onto the jobs as the message says.
- 3513048: `stackra validate --repository` passes in a new app of every starter profile (`minimal`, `internal`, `full`). The
  layout rule's required root entries are now per template (`LAYOUT_REQUIRED`): the stackra template requires only
  `README.md` and `AGENTS.md`, with `.agents/` and `docs/` allowed but not required, and the neutral template still
  requires `.agents/` and `docs/`. A repository can require more of itself in package.json `stackra.layout.required`
  (core requires `.agents` and `docs` this way). A repository whose `.agents/agents.yaml` names no `template` (every app `stackra create` writes) is held to
  the stackra template (`DEFAULT_LAYOUT_TEMPLATE`), not the neutral one, and Flow's root config file is no longer read: Flow is
  retired, so its preset no longer picks the template. The new default allows every neutral entry, so no repository gets
  a new finding. `.flow/`, Flow's root config file and the `@stackra/flow-preset` template name stay allowed for this release
  only and are deprecated. The JSON-config rule holds a starter overlay source (a file under `starter/<profile>/` in a
  repository with `stackra.starter.yaml`) to the rule of the path `stackra create` writes it to, so an overlay source
  such as `starter/minimal/.claude/settings.json` needs no `.overlay` rename.
- cc85783: The JSON-config rule of `stackra validate` holds a starter overlay source to the rule of the file it becomes: in a
  repository with `stackra.starter.yaml` at the root, a file under `starter/<profile>/` is checked as the path after
  that prefix, which is where `stackra create` writes it. An overlay source such as `starter/minimal/.claude/settings.json`
  therefore passes without a `.overlay` rename, and one whose target the rule refuses is still reported under its own
  path. The two allow-list entries for the retired Flow preset package's surfaces are removed (the package is gone);
  the `.flow/` and Flow root config entries are deprecated and stay for this release only.
- aff09a3: Figentra Flow and the spec gate are retired (owner's ruling of 2026-12-04). The rule "no code without an answered
  questionnaire and a plan" stays as a written rule, with no hook, gate or check.
  
  - `@stackra/agents` keeps only the agent-file projection (`syncAgents` and the pure projection functions). The spec
    gate and trace (`runSpecGate`, `runSpecTrace`, every spec, tier, lane, scope and trace rule), `loadAgentsConfig`,
    `AGENTS_CONFIG_SCHEMA`, `AgentsConfigError`, `specDir`, `gitOutput`, `readIf` and `testsText` are removed.
    `.agents/agents.yaml`'s `tracker` and `specs` keys are read by nothing; `template` is still read by the layout check.
  - `@stackra/cli`: `stackra spec gate` and `stackra spec trace` accept every call they took, print a retirement notice on
    stderr and exit 0, hidden from the command list; they are removed after 0.34.0, so drop any call to them. The `spec`
    phase of `stackra check` and `stackra validate` is gone; `--only` and `--skip` still accept the name `spec` in this
    release and it selects nothing.
  - `@stackra/repo-checks`: `specFindings` and every `spec*` check, constant and type are removed (`SPEC_PATTERN`, the
    test-placement rule for `.spec.` file names, stays). The `mise-action-version` rule no longer skips a workflow Flow
    generated: a workflow Flow left behind is the repository's own and must pin mise like any other.
- e16e1fc: `stackra validate` checks threat models (constitution SEC10, STA-316). A member's `docs/threat-model.md` must open with
  an `ASVS level: L1|L2|L3` line and a `Reviewed: YYYY-MM-DD` line, then hold `## Assets` (asset, where it lives, class),
  `## Trust boundaries` (a numbered list) and `## Threats and controls` (threat, control today, open work), in that order;
  a class is `internal`, `confidential`, `pii` or `secret`, and a threat whose control today is "None" must name the
  issue that tracks it. The shape is checked wherever such a file exists (rule `threat-model`). In the Stackra repository,
  every member under `packages/security/` and those in the new `THREAT_MODEL` constant must keep one, and the platform
  page `apps/docs/src/docs/customers/threat-model.mdx` must link each of them (rule `threat-model-index`). New exports:
  `THREAT_MODEL`, `checkThreatModel`, `checkThreatModelIndex` and `needsThreatModel`.

### Patch Changes

- c9478e4: `stackra create` writes the registry it fetched the starter from (`--registry`, `STACKRA_REGISTRY`, else the Stackra
  registry) into the new app's `.npmrc`, and moves every scope line the starter maps to the default registry with it, so
  an app made from a mirror or a local registry installs from that registry too. `@stackra/repo-checks` knows the one
  unscoped member, `create-stackra`, the `npm create stackra` initializer (ADR 0199, amendment of 2026-11-27; STA-2897).
- 8a465a8: The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
  changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
  and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.
  
  `@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
  `stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
  keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
  defaults (the `figentra` profile and all four regions).
- 02157dc: `MUST_STAY_JSON` names the benchmark harness's `framework.json`, `agent-script.json` and `settings.json`. The runner
  under `benchmarks/` is plain Node with no dependency and reads them with `JSON.parse`: Node has no YAML parser, and a
  `.jsonc` name would promise comments that `JSON.parse` rejects. Without the entry `stackra validate --repository` reported
  all ten files as configs that should be YAML or JSONC.
- a47e963: `stackra validate --repository` no longer reports Runway's root defaults table as a reader of a field that nothing
  reads yet: the table names `ttl` only to give it a built-in value, as a schema constant does.
- fea91eb: `npmMetadataFor` and the member file check give a member published to npmjs (`UNSCOPED_PACKAGES`, today only the
  `create-stackra` initializer) the repository, homepage and issues URLs of `stackra-inc/stackra`, the repository whose
  workflow signs its npmjs provenance: npm refuses a provenance publish whose `repository.url` names another repository
  (STA-2897). Every other member keeps the repository's own URLs.
- 2f1e2c2: `SKILL_TECH_ALLOWED` keys its house-skill allowance under the renamed skill `backend-gen-and-runtime-target` (formerly
  `backend-gen-and-encore-target`), so `stackra validate --repository` keeps accepting it.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.

## 0.33.1

### Patch Changes

- d60f9d5: A service's Encore app resolves its `#` imports, and its typecheck no longer resolves a compiled workspace package's
  `#` imports into the service. Encore honours only the first `./` target of a tsconfig `paths` key, so
  `stackra encore:prepare` writes, and `stackra validate --repository` expects, each package.json `imports` key with its
  first target only (`pathsOfImports`). And because tsc applies `paths` to every package a service compiles, gen writes
  the service's `.stackra/tsconfig.typecheck.json` (its tsconfig without `paths`), and `stackra typecheck` runs on it in a
  service. After upgrading, run `stackra encore:prepare` in each service and regenerate (ADR 0091, rule 4 as corrected
  2026-11-10).

## 0.33.0

### Patch Changes

- 6186329: A service's tsconfig no longer needs `baseUrl` for Encore. TypeScript 7 removed `baseUrl` (TS5102), so the rule from 0.30.0 broke typecheck in a TS 7 repository (INVOICING).
  
  - **The service check:** it now requires only `compilerOptions.paths` equal to package.json `imports`, which resolve from the tsconfig's folder. It refuses a `baseUrl`.
  - **`stackra encore:prepare`:**
    - it removes an existing `baseUrl`;
    - it writes package.json and tsconfig.json with gen's `formatJson`, now exported from `@stackra/gen`, in the repository formatter's layout, so the format check passes after it.
  
  Bump step: run `stackra encore:prepare` in each service, or delete `"baseUrl": "."` from its tsconfig.
  
  `stackra encore:prepare` also keeps a tsconfig's file contract written inside the braces (NOTIFY's services). Before, it kept only the `//` lines above the object, so the contract was dropped and the format check failed. `encore.dev` stays the literal catalog version (ADR 0091 rule 3): Encore rewrites `catalog:` to `^<version>`, which breaks the frozen install.
- 6186329: The `encore.dev` version a service pins can live in the root package.json as `stackra.encore`, so a repository whose
  services pin the literal keeps no unused catalog entry for it. `encoreReferenceVersion` (exported from
  `@stackra/repo-checks/node`) reads `stackra.encore` first and falls back to the default catalog's `encore.dev`; the
  service check and `stackra encore:prepare` use it. A repository that keeps the version in its catalog needs no change.
- 41a5ff0: The test-placement check refuses an `.e2e.page.tsx` (a package's end-to-end page) outside a `__tests__/` folder, and accepts one directly in it.
- 0a57fb3: The JSON config check now accepts a docs member's `docs/content/**/meta.json`, which Fumadocs reads by that fixed name, and gen's shipped JSON Schemas in `packages/developer/gen/schema/`.
- 93d63bb: `stackra validate --repository` no longer asks a prompt's evaluation dataset to become `.jsonc`. `@stackra/ai` binds a
  code prompt's evaluations by the fixed asset name `<module>::ai/<stem>.eval.json`, so `assets/ai/**/<stem>.eval.json`
  joins `MUST_STAY_JSON`; any other JSON under `assets/ai/` is still flagged.
- 7d0e16f: The layout rule reads the `@stackra/flow-preset` preset as the stackra template, so a repository that names the package
  (T142) keeps its root entries. The format rule keeps the preset package's `surfaces/opencode.jsonc` and
  `surfaces/settings.json`, which Flow reads by exact name.
- 6186329: `stackra validate --repository` reads a preset folder in Flow's configuration file (`"preset": "./…"`) by the `preset.id` its
  `preset.yml` declares, so a repository that names its preset by folder gets that template's layout check. A folder
  whose id is no template, or that has no `preset.yml`, is still refused as having no template.
- 52d2593: `REVIEWED_ANONYMOUS_SURFACES` records Figentra Notify's marketing opt-out link (`preferences.opt_out.apply@1`) as
  reviewed: a signed single-use token is its only input and credential, it only records an opt-out in the token's tenant,
  and 30 calls a minute bound it.
- 89253a8: The runway unread-fields check no longer takes Pulumi's `aws.ecr` namespace (`new aws.ecr.PullThroughCacheRule(...)` in infra-aws's Docker Hub cache) for a read of the runway field `providers.aws.ecr`, which nothing reads yet. It made main's `validate --repository` fail twice.

## 0.32.0

### Patch Changes

- ba6eed7: `catalogEncoreVersion` now also reads pnpm's `catalogs.default` form of the default catalog, which is where Flow keeps its pin. Before this, `stackra encore:prepare` and the service check found no `encore.dev` version in such a repository. The top-level `catalog:` form still wins when a file has both.

## 0.31.0

### Patch Changes

- 2ba26cd: `checkouts.checkout_page.submit@1` is a reviewed anonymous surface. Figentra Pay's hosted page sends the payer's
  details and terms acceptance with the session's HMAC client token, checked as `load` checks it. A per-session bucket
  (10 a minute) bounds the calls, and a row lock binds the session once. The details reach payments in the call and are
  never stored; the acceptance's IP address and user agent come from the call, never from input.
- ebfd942: `runMobileJob` reads mobile `whiteLabel.entitlement`: a scope-started white-label build is refused unless the
  variant's new `entitlements` list holds it. The field leaves `RUNWAY_UNREAD_FIELDS` and its schema description no longer
  says "Not read yet".

## 0.30.0

### Minor Changes

- 5b064da: `stackra validate --repository` holds a service to what Encore needs at the member root: `dependencies.encore.dev` is the one allowed literal and must equal the default catalog's `encore.dev` (`catalog:` is refused), and its tsconfig carries `baseUrl` "." and `paths` equal to its package.json `imports`. A repository with services must gitignore `services/*/encore.app`. New exports: `checkEncoreService`, `catalogEncoreVersion`, `pathsOfImports`.

## 0.29.0

### Minor Changes

- 856207e: `stackra validate --repository` checks the skill and agent sources: a skill that teaches rejected technology (ADR 0227) without a reasoned allowance, and an agent that names a missing path, is told to run a command without Bash, sets
  an OpenCode `allow`, names the retired `sdlc` plugin, or is routed to OpenCode at a tier OpenCode does not run. These
  are the checks core's agents-sync script ran, moved here now that Flow projects `.agents/` (STA-2098 H6).
- 6f43cd8: `stackra constitution` writes `.flow/constitution.md` (the file Figentra Flow's `flow-*` commands read) from the docs
  laws, and `stackra validate --repository` reports it missing or out of date (`constitution`). It was rendered by core's
  agents-sync script, which retires now that Flow projects `.agents/` (STA-2098 H6).
  
  The stackra preset's workspace-layout rule and guard hint name the docs site as Fumadocs on a Worker (ADR 0514), not
  Mintlify.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

### Patch Changes

- e9d32d7: `checkJsonConfigs` lets a test fixture under `__tests__/fixtures/` stay `.json`: it is a provider's own wire format, a
  recorded API answer the test parses exactly as the provider sends it. Product repos no longer fail `json-configs` on
  their connector fixtures.
- 15b5fd2: `checkouts.checkout_page.choose_method@1` is a reviewed anonymous surface: it binds the payer's method choice to an
  unguessable session id with a per-session rate limit, answers only the bound provider session's widget, and returns
  no data beyond that session.

## 0.25.0

### Patch Changes

- e997ead: Tenant isolation tests must run on real Postgres. PGlite, the memory database driver and the test container's
  superuser all skip row-level security, so a unit test that "tenant B cannot read tenant A" passes even when the
  policies are wrong.
  
  - `stackra validate --repository` has a new check, `isolation-tier`: a test that imports `assertRowSecurity` or
    `tenantIsolationOptions` from `@stackra/database/testing` or `@stackra/tenancy/testing` must be a `.int.test.ts`.
  - The tenancy rule gains point 8: an isolation test runs in `test:int` on Postgres, as the service role that cannot
    bypass row-level security, with each read inside `TenantIsolationService.withTenant`.
  - The preset ships the `security-tenancy-isolation-test` skill again, rewritten with a working example.

## 0.24.0

No changes in this release.

## 0.23.0

### Patch Changes

- 6edeee4: Peers no longer fork a product's install. pnpm gives a package one variant per set of resolved peers, so an optional
  peer one member installs and another does not split every dependent in two: a product with connectors (react-dom for
  their tests) and a pglite service resolved two copies of @stackra/integrations, whose classes then failed each other's
  checks. `@stackra/database`'s test-only packages (PGlite and its extensions, Faker, Testcontainers) are no longer peers:
  its testing entry loads them from the member running the tests, as their devDependencies. `react-dom` is a required peer
  of `@stackra/ui`, `@stackra/app` and `@stackra/notifications`. `stackra validate` refuses a test-only package as a
  library's peer and an optional `react-dom` (`forking-peers`).

## 0.22.0

### Patch Changes

- 157ddff: `checkouts.checkout_page.framers@1`, the edge's frame-ancestors callback for Figentra Pay's checkout (STA-2564), is a
  reviewed anonymous surface: it answers only the checkout's configured public embed origins and fails closed.
- 3a9a6be: `@stackra/integrations` is a peer of every library that uses its values (payments, webhooks, documents, notifications,
  pricing, achievements, loyalty-kit), no longer a dependency. As a dependency, pnpm resolved a second copy in a product,
  so a Connection's base and `makeConnection` came from different copies and every Stripe call failed with "StripeConnection
  was not loaded by a ConnectionStore". `stackra validate` refuses the mistake (`hosted-peers`, `HOSTED_PEER_PACKAGES`).

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

### Patch Changes

- b800ae4: An `@figentra-oss/*` member inside a product repository may carry its own open-source LICENSE instead of the root
  licence, because the registry's `@figentra-oss` scope refuses the commercial licence.
- 3aaf758: The neutral and stackra layouts allow a root `STATE.md` and `llms.txt`, which every repository now keeps (the repo's
  current state and its agent index), so `stackra validate` stops reporting them.
- 619099f: `checkYamlFlowMaps` reads every document of a multi-document YAML file, so a Maestro flow (its config, `---`, then
  its commands) validates. A service's `assets/defaults/*.json` stays JSON: it is imported as a JSON module, which
  takes no YAML and no comments.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

### Patch Changes

- a32f323: The layout check reads package.json `stackra.layout.banned`: a repository lists retired names, and any path carrying one
  (in any case, outside `adr/` history) is a finding.

## 0.16.0

### Minor Changes

- 585f9de: `stackra validate --repository` checks the repository layout (ADR 0526): the root holds only its Flow preset's
  template entries, its member folders, `tools/` with a README and the extras package.json `stackra.layout.allow`
  declares with a reason; never a root `src/` or a `scripts/` or `bin/` folder, and no path named `figentra-flow`.
- 33c88a5: The structure phase refuses a public id prefix that models of two different apps or services share (ADR 0135).
  Each finding names both models and their files and suggests a prefix no member uses. Members hosting the same
  package model keep its prefix; a clash inside one member stays gen's `prefix_duplicate`.

### Patch Changes

- 31378e6: The layout check allows the agent surfaces Flow's `sync` renders for every preset (`.mcp.yaml`,
  `opencode.jsonc`, `.opencode/`) in the neutral template too, so a neutral repository and a Stackra
  product on Flow 0.6.4 pass.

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

### Minor Changes

- 46951df: The root runway carries the estate figentra/infra derives from (ADR 0524): `environments.<env>.region` (`me`, `eu` or
  `ksa`), which `runway validate` and `stackra validate --repository` require on a product's staging and production;
  `providers.aws.budgets.monthlyUsd` (default 300) beside the open thresholds; and `providers.cloudflare.records`, the
  non-Worker DNS records (verification TXT, MX, CAA) under a declared zone, an MX with its priority and only A, AAAA and
  CNAME proxied. `providers.aws.region` and `providers.aws.accounts` are deprecated: `runway validate` warns, and they go
  in the next release. Runway exports `checkEnvironmentRegion`, `deprecatedFields` and `RegionKey`.

## 0.10.0

### Minor Changes

- 242ebe4: `checkDestinations(root)` refuses a destination or target block no driver serves (owner decision O8):
  destinations must be `encore-cloud`, `cloudflare-workers`, `eas` or `mintlify`, and target blocks one of
  those, `npm` or `electron-release` (the desktop feed origin builds read). `stackra validate` runs it on the
  root runway. Core's dev environment drops its `compose`, `vite-dev`, `expo-dev` and `mint-dev` lines.
- 0d65e3f: The `cloudflare-workers` provider now renders each Worker's wrangler config from `runway.yaml` before it deploys
  (ADR 0519, STA-1989): the member's `wrangler.jsonc` stays the code facts, and the merged operational settings (the
  base, the preset, `defaults`, the member and its `environments.<environment>` entry) are added in wrangler's keys.
  `renderWranglerConfig` is exported from `@stackra/runway`, and a member may now set `environments`. `stackra
  validate` refuses an operational key (`compatibility_date`, `workers_dev`, `observability`, `routes` and the rest) in
  a new member's `wrangler.jsonc`; the four existing Workers are listed until they deploy through the provider.

## 0.9.0

### Minor Changes

- ca1614e: `checkRequires(root, service)` reports each `valkey` entry of a service runway's `requires` that no environment's cache driver serves, at `requires.<name>`; `stackra validate` (`checkRunwayFiles`) now runs it for every service runway against the root (STA-2049).
- cbbe4e3: Add the `docs` registry kind (STA-1920, ADR 0514 decision 10). `StackraKind.Docs` is a product's content-only docs
  package, `@figentra/<product>-docs`: MDX pages and their Fumadocs `meta.json` in `content/`, plus assets, with no code.
  `STACKRA_MANIFEST_SCHEMA` accepts `{ "kind": "docs" }` with nothing more. `pnpm validate` places a docs package at the
  repository's `docs/`, asks for no tier, turbo.jsonc or tsconfig, requires `content/`, and treats it as UNLICENSED like
  an app. `stackra add` never installs one: the docs hub depends on it.
- 75e94ff: `stackra validate --repository` refuses a paid job (a macOS, Windows or larger runner, also through `strategy.matrix`; `eas build`; a device farm run) on a branch push, pull request or merge queue trigger, and, in a job with no `environment:`, a deploy credential in its env or a deploy variable or secret read in a step's env, `with:` or `run:` (rule `workflow-triggers`, `checkWorkflowTriggers`; STA-256, ADR 0166, 0167).

### Patch Changes

- 2aeaec8: `writeDevFacts(root, lane)` in `@stackra/runway/node` writes `.stackra/dev/ports.json`, the file `readDevFacts` reads: each member runway's dev url, port, host, https, TLS files and Electron dev ports with the lane offset applied. `stackra dev` calls it before the member tool starts (lane from `STACKRA_LANE`, default 0). The app runway's `environments.<env>.desktop.devtools` is now read, so it leaves `RUNWAY_UNREAD_FIELDS` and its "Not read yet" schema note.
- 93bb1e7: `buildProduct` writes a product's `surfaces.ops.contributes` as a declarative `ops` bundle (the contributions file and its manifest, targeting `ops@1`), and `publishProduct` uploads it and writes its canary or release row like any surface. The root runway schema no longer marks `surfaces.ops.contributes` and its fields "Not read yet", and the list of runway fields not yet read drops them.
- da0af20: The runway schema copy check now says to put the zod-derived text in the canonical `tools/schemas` file and copy it
  to runway's `schema/`, instead of only `cp`, which overwrote a correct copy with a stale canonical file.

## 0.8.0

### Patch Changes

- 67e7e8f: The runway schemas drop the fields that no repository set and nothing read (STA-2028), so each of these keys now
  fails `parseRunway` and `pnpm validate`:
  
  - root runway: `resources.<name>.reason` (ADR 0493's reason rule is the workloads');
  - app runway: `brands` (ADR 0335 puts brands in `stackra.config.ts`), `release.pwa` (ADR 0326 decision 6),
    `release.desktop.channels`, `release.desktop.signing` and `release.desktop.platforms` (ADR 0344 decision 7; they
    return with the desktop release job), `release.mobile.whiteLabel` (the root `mobile.<app>.whiteLabel` is the one
    read), and `release.mobile.profiles.<profile>.distribution`, `.developmentClient`, `.simulator`, `.androidApk` and
    `.autoIncrement` (`easJsonOf` sets them);
  - app runway environments: `aliases`, `e2e`, `pwa`, `desktop.rollout` and `mobile.devClient`.
  
  The app runway's `release.desktop`, `release.mobile`, each mobile profile and each environment's `desktop` and `mobile`
  blocks are now strict. `brandsOf`, the `Brand` type and the `brands` entry of the runway facts are removed with
  `brands`; nothing called them.
  
  Kept, marked "Not read yet" in their description and in repo-checks' `RUNWAY_UNREAD_FIELDS`: the
  `surfaces.ops.contributes` children (STA-2003), the app `health.path` and `health.expects` (Runway plan PR 13) and the
  app environments' `desktop.devtools` (STA-2029).

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

### Minor Changes

- e250d4f: Gen writes one `registerActions([...])` in each member's `#stackra/registrations`, a row per action and query with its
  locked key, permission, risk, effects and input schema, so the pipeline validates input and checks the permission of
  every call. `IamAccessControlDriver` now refuses a call with no registered permission instead of letting it through,
  and lets an anonymous caller past `require` and `authorize` only for a class whose `actors` list `anonymous`; the
  manifest marks such a call `anonymous: true` and its OpenAPI operation takes no security. `stackra validate` lists
  every anonymous-callable call, and a test pins today's five (STA-2025).
- 2ed03e2: The 32 runway fields that the repositories set but nothing reads yet now say so in their JSON Schema description, with
  the work that will read them ("Not read yet (Runway plan PR 12, STA-2001)"); `environments.*.deploy.gate` is marked a
  deprecated alias of `release.gate`. No field is removed and parsing is unchanged. `@stackra/repo-checks` adds the
  `runway-unread-fields` structure check (`checkRunwayUnreadFields`, `RUNWAY_UNREAD_FIELDS`): it fails when the list and
  the schema notes disagree, or when the runway, CLI, gen or infra sources read a field still listed as not read.

## 0.5.1

No changes in this release.

## 0.5.0

### Patch Changes

- 0263e54: `MUST_STAY_JSON` accepts the root configuration file Figentra Flow reads by its new name since 0.2.2,
  as well as the old `figentra-flow.config.json` (STA-1942).

## 0.4.0

### Minor Changes

- 1ba7227: `connectors` is a package category: one provider's Integration and Connection classes per package, `packages/connectors/<provider>`, tier lib. `CATEGORIES`, `StackraCategory`, the scaffold and the manifest schema accept it.
- c9cf778: Place the `approval-condition` kind in the `access` group (STA-1724, ADR 0509).
- 3ace90d: Add the read-only spec checks (STA-1669) as published code: `specFindings` runs the stage gate of every changed
  `.agents/specs/<prefix>-<n>-<slug>/` folder, the foreign-status, bug-lane and lane gates and the trace rules over injected
  git and file access, with the building blocks `specCheckStage`, `specCheckClarified`, `specCheckPlan`, `specCheckTasks`,
  `specCheckLane`, `specCheckForeignStatus`, `specCheckBug`, `specTrace`, `specTraceProblems`, `specDrift` and the parsers.
  The issue prefix is read from the repository's own spec folder names (`os-12-billing` is key `OS-12`), not fixed to one team.

### Patch Changes

- 3ce01cf: A package's entity list is a committed generated contract, `src/node/entities.gen.ts`, written by `stackra gen` and kept
  fresh by `stackra gen --check` (ADR 0294 R10 and ADR 0295, amended 2026-11-01, STA-1874). Each package's `./node` now
  ships its `<KEY>_ENTITIES` inlined in the build instead of importing the gitignored `.stackra/gen/entities/` at runtime,
  which failed: the 0.3.0 builds of these packages carry that broken import until this release. `stackra validate`
  expects the re-export from `#node/entities.gen`, and the doc standard skips `*.gen.ts` files.
- aa21e6b: Gen reads a consumed service from a sibling folder or from a dependency whose `package.json` has `stackra.kind`
  `contract` (a producer's published `stackra.manifest.json`, OpenAPI and lang, no source) and whose manifest `member` is
  the service, never by matching a dependency's member name, which could pick a package's manifest for a service of the
  same name. A contract package is never hosted. Its client and lang are generated; a listener of its events is refused
  with `client_event_remote_transport` until the event-transport ADR. `StackraKind` gains `contract` (a new kind, so
  skills is minor); `stackra add` does not offer it; repo-checks asks a contract package only for its kind and manifest.
- e4383ce: The config phase refuses a file under a `__golden__` folder that git would ignore (`checkIgnoredGoldens`), so a golden can no longer go uncommitted.
- e457ad6: `json-configs` allows the lines tool's `tools/lines/{expected,fixture}/*.json`, an app's `capabilities.json` (Runway's
  `capabilityConfig`) and a worker's `edge.json`, each read as strict JSON (STA-1794).
- d4ae604: `stackra validate` no longer asks to convert seed data under `assets/seeds/**/*.json` to YAML: the seeders read it as
  JSON, so it joins `MUST_STAY_JSON`.
- 3bda222: `checkToolPins` and the `tool-pins` finding of the `config` phase: every `"npm:<name>" = "<version>"` pin in `mise.toml`
  must match a `pnpm-workspace.yaml` catalog pin, so the commit hooks' oxlint and oxfmt run the members' versions
  (STA-1865).

## 0.3.0

### Minor Changes

- 7a2d4cc: Add `checkAdrNumbers` and the `adr-numbers` rule in the config phase (STA-1732): when a repository keeps
  `apps/docs/adr/numbers.yaml`, every `NNNN-<slug>.mdx` ADR page must have its number registered there with the
  same slug, and no number may be used twice.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- b369e36: `MUST_STAY_JSON` accepts the root `figentra-flow.config.json`: Figentra Flow reads its configuration by that fixed name
  as strict JSON (ADR 0503).
- 3e7699f: `json-configs` allows the committed `openapi.json` gen writes at each member root (ADR 0294 R10), and a product repo's
  flat `assets/lang/<locale>.json` beside the `assets/lang/<locale>/<namespace>.json` form (STA-1737).

## 0.2.0

### Minor Changes

- 32bec80: `checkDocFile` now also requires a TSDoc block on symbols exported through a local `export { … }` list or
  `export default name`, on `export default <expr>`, and on each member of an `enum` or const-object enum (`Enum.of({ … })`
  or a literal-valued `{ … } as const`; a one-word label is enough there). `isDocScoped` now covers `.mts` and `.cts`
  sources.
- c4f295e: <!-- Purpose: release note for the HeroUI Pro removal: no member may depend on HeroUI Pro. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0469. -->
  
  `checkMember` refuses HeroUI Pro (`PRO_DEPENDENCIES`: `@heroui-pro/react`, `heroui-native-pro`) in every member, apps
  included: Stackra ships free HeroUI and its own components only (ADR 0469).

### Patch Changes

- 2f56702: `stackra validate` accepts a product root's `brand.json`: the brand CLI (`figentra-brand pull`) reads and writes it as
  strict JSON, so it joins `MUST_STAY_JSON` instead of failing the config check in every product.
- dcde851: In a product repository, validate no longer applies the Stackra repository's own member rules: the package names by
  placement, the MIT licence, `sideEffects: false`, the stackra `repository` and `publishConfig`, and the brand NOTICE.
  A v3 service needs `stackra.config.ts` but no root module file, which v3.1 R12 writes only when it says something.

## 0.1.0

### Minor Changes

- 6a03936: Member metadata for people and agents (ADR 0453 decision 11, amendment of 2026-10-27, STA-1072). `@stackra/skills`
  adds the `package` kind's `tier`, `category`, `runtimes` and `summary` to `StackraManifest` and
  `STACKRA_MANIFEST_SCHEMA`, with the vocabularies `StackraTier`, `StackraCategory` and `StackraRuntime`.
  `@stackra/repo-checks` adds `checkMemberMetadata` (keywords, repository, homepage, bugs, author, engines, the `stackra`
  field against the folder and its turbo tags), `npmMetadataFor`, `turboTagsFor` and `MEMBER_METADATA`, run by the
  `structure` phase in the Stackra repository. `stackra new` writes the field, the tags and `--summary`.
- 954bf08: Enforce the ORM boundary and the raw SQL reason (gap mo23, ADR 0097 amendment of 2026-10-29). `boundaries.jsonc`
  bans `@mikro-orm/*` imports outside `@stackra/database`; `@stackra/model` may take `Collection`, `Ref` and `Reference`
  from `@mikro-orm/core`, and its ORM adapters the rest. `checkRawSql` (rule `raw-sql` in the structure phase) holds
  every raw SQL call in member source to a `// raw-sql:` reason (ADR 0160), with `RAW_SQL_BASELINE` as a ratchet for
  the calls that had none.
- 512884e: <!-- Purpose: release note for stackra-189: the Pro dependency rule after @stackra-pro/ui left figentra/stackra. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0461 (decision 3), ADR 0310. -->
  
  No member of figentra/stackra may depend on an `@stackra-pro/*` package, apps included (`PRO_SCOPE`, ADR 0461):
  `@stackra-pro/ui` moved to figentra/stackra-pro. HeroUI Pro (`PRO_DEPENDENCIES`: `@heroui-pro/react`,
  `heroui-native-pro`) stays apps-only. The Pro wrapper's Keygen publishing check and the `PRO_WRAPPER` export are
  removed, `expectedName` no longer maps `packages/design-system/ui-pro` to `@stackra-pro/ui`, and
  `SEVEN_LANGUAGE_MEMBERS` drops `packages/design-system/ui-pro`.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- 830ea4a: New `@stackra/native-customer-display` (ADR 0478): the `StackraCustomerDisplay` Expo module (an Android `Presentation`
  and an iPad external-display scene, moved unchanged from the mobile app's `src/native-sources/customer-display/`) with
  `ExternalCustomerDisplayDriver` behind the unchanged `CustomerDisplay` port, and its config plugin. `@stackra/peripherals`:
  `ExternalCustomerDisplayDriver` leaves the `.` entry for the new package (same driver name `external`); import it from
  `@stackra/native-customer-display`. `@stackra/repo-checks`: `checkNativeModules` no longer exempts the mobile app's
  customer display (STA-1533).
- de58cb5: `checkGitignore` accepts `**/.stackra/*`, the line that ignores the generated folder in every member.
- 3047b44: json-configs allows a product's `assets/landing/*.json` page documents: `stackra dev` seeds the os/landing shell
  with the content folder's `.json` files, so they stay JSON like lang catalogues.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.

Written by Changesets on release; never edited by hand.
