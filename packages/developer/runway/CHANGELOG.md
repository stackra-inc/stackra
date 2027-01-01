# @stackra/runway

## 0.39.0

### Minor Changes

- eb5fe8b: Add `neon` as a first-class managed Postgres driver in Runway's data cluster schema (`DATA_CLUSTER_SCHEMA`), with Neon REST API v2 cluster and provisioner drivers (`NeonDatabaseClusterDriver`, `NeonDatabaseProvisionerDriver`), direct TLS Cloudflare Hyperdrive wiring (caching off), and preview branch cluster unification (`previewDatabaseOf`).

### Patch Changes

- @stackra/console@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Minor Changes

- 9e9d8eb: Replace the retired `mintlify` Runway docs target with `fumadocs` (ADR 0514) and add a dedicated `static-site` target for prerendered and static asset exports (ADR 0284).
  
  - **New `static-site` target & `DeployKind.Static`**: adds `targets["static-site"]` (`STATIC_SITE_SETTINGS_SCHEMA`), `renderStaticSiteWranglerConfig`, and `StaticSiteProviderDriver` supporting `build`, `outputDir`, `notFound` (`404-page` | `single-page-application` | `none`), `htmlHandling`, `domain`, `routes`, `deployOn` (`pull-request` | `merge-to-main` | `promote`), `checks`, single-site or multi-`members`, and Cloudflare Workers static assets (default) or Cloudflare Pages (`provider: "cloudflare-pages"`).
  - **`fumadocs` replaces `mintlify`**: removes `targets.mintlify`, `MintlifyProviderDriver`, and `mintlifyProjectDir`, replacing them with `targets.fumadocs` (`FUMADOCS_SETTINGS_SCHEMA`), `FumadocsProviderDriver` (delegating to `StaticSiteProviderDriver` with Fumadocs defaults), and `fumadocsProjectDir`.
  - **Breaking-change note (pre-1.0)**: removing `targets.mintlify` and `MintlifyProviderDriver` is a breaking schema/API removal (previously deprecated with a one-release notice); under Stackra's `0.x` fixed version group (`@stackra/*`), this ships as a `minor` bump (`0.37.1` -> `0.38.0`). If Stackra's release policy treats breaking removals as `major`, adjust this changeset to `major`.

### Patch Changes

- f9d7761: Code-scanning fixes from the 9 December security audit (STA-3975, SEC-08). `htmlToText` (`@stackra/support`) and
  `richTextPlainOf` (`@stackra/ui`) strip tags and comments until nothing changes, so a nested fragment such as
  `<scr<b>ipt>` no longer leaves a tag in the text. The XLSX reader's XML check (`@stackra/data-transfer`) drops comments
  and CDATA the same way. The file-contract lint rule (`@stackra/coding-standard`) no longer backtracks exponentially on
  a long shebang line. `stackra gen` writes generated import specifiers through one escaper that also escapes `<`, `>`,
  U+2028 and U+2029; today's generated files do not change. Runway's Encore deploy tree replaces every `*` of a
  package `imports` target, as Node does. The Electron sign-in listener draws its loopback port with `randomInt`. No
  API changes and nothing to do on upgrade.
- 7b479cf: `@stackra/vite-plugin` no longer installs `@stackra/runway` (STA-3931). It used runway for one type, `DevServerOptions`, which now lives in `@stackra/contracts`; `@stackra/runway/node` re-exports it, so existing imports keep working. Counted from the lockfile, the Vite plugin's production closure drops from 453 packages (15 workspace) to 395 (13 workspace); runway's is 67 (6 workspace), none of them runtime.
  
  - `DevServerOptions` moved from `@stackra/runway/node` to `@stackra/contracts`. Import it from `@stackra/contracts`; the runway re-export stays for one release.
  - A new guard beside the CLI's (STA-3917) counts the production install closures of `@stackra/runway` and `@stackra/vite-plugin` from `pnpm-lock.yaml` and fails when either holds a runtime package or grows past `TOOLING_INSTALL_BUDGETS`.
  
  ADR 0003 is amended (2026-12-09: developer tools never install a runtime package).
- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/console@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/console@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- 4c69ecf: `@stackra/cli` no longer installs the `@stackra/app` runtime (STA-3917, owner ruling "slim the cli"). `pnpm dlx @stackra/cli` used to pull in the app runtime and everything under it (CSP, cache, database, notifications' dependencies) for a handful of names. Counted from the lockfile, the CLI's production closure drops from 450 packages (66 workspace packages, 9 of them runtime) to 244 (19 workspace packages, none runtime).
  
  - The CLI signs dev tokens itself: `stackra dev`, `stackra dev token` and the console line of `stackra dev` use the CLI's own copy of the dev issuer's facts and signer. `@stackra/app` keeps the verifier; a parity test holds the two equal, and a CLI-made token is still checked against the app's `verifyCallToken`.
  - `EdgeKvPrefix` and the `EdgeKvWriter` port moved from `@stackra/app/contracts` to `@stackra/contracts`. `@stackra/app/contracts` re-exports both, so existing imports keep working, and a driver bound to the port resolves as before; the port's manifest key is now `contracts.EdgeKvWriter`. `@stackra/runway` no longer depends on `@stackra/app`.
  - A new CLI test counts `@stackra/cli`'s production dependency closure from `pnpm-lock.yaml` and fails when it holds a runtime package or grows past `CLI_INSTALL_BUDGET.packages`.
  
  ADR 0282 is amended (2026-12-09: the slim CLI).
- dac959f: `stackra dev` runs a service on local workerd with no Docker when the dev environment sends services to Cloudflare
  Workers (`environments.dev.destinations.services: cloudflare-workers`, which `stackra create --target workers` now
  writes with the Workers driver preset). It exports the dev Workers build, uses the Postgres `DATABASE_URL` names or
  starts PGlite (`@electric-sql/pglite-socket`), migrates it, serves through `wrangler dev` with local queues, Durable
  Objects, KV and R2, fires the Cron Triggers every minute and reloads on edits. Runway adds `DevServiceRuntime`,
  `devServiceRuntimeOf`, `WORKER_DEV_SETTINGS` and `renderWorkerDevConfig`. A dev environment without the line keeps
  the self-hosted engine and its Docker dev compose (STA-3294).
- c9b8037: Check the whole non-interactive EAS sequence before a build or submit (STA-3701).
  
  - `runway eas preflight <app>` checks, for the platform and action: `submit.<profile>.ios.ascAppId` in `eas.json`, an
    App Store Connect API key (named in the submit profile, or linked on Expo and recorded as
    `mobile.<app>.eas.ascApiKey: expo`), the Apple team id and type (`identity.ios.team`, `eas.appleTeamType`), and the
    first Android upload by hand (`stores.google.firstUpload: done`). It names each missing step with its fix and exits 1,
    and notes a capability change since `--since` so the profile is refreshed.
  - `EasProviderDriver` takes `preflight` (run before a store build and before a submit with the job's or the build's
    platform; an error stops the job before eas runs) and `env` (the Apple team variables, passed to `eas build` and
    `eas submit`). The mobile job (`runMobileJob`, a merge-started build) and the product deploy's submissions
    (`deployProduct`, iOS: the linked API key and the Apple team) set both, so the check runs in the real pipeline. A
    scope's white-label build never gets the root app's Apple team.
  - New exports: `easPreflight`, `appleTeamEnvOf`, `EAS_SEQUENCE`, `EasSequenceStep`, `APPLE_TEAM_TYPES` and the type
    `EasPreflightFinding`.
- ed73bf9: **Generated code now typechecks, and every library member checks it.** The `library` preset of `@stackra/typescript-config` includes `.stackra/gen` and `.stackra/entry`, so a type error in what `stackra gen` writes (a schema, its `X$Check`, the wiring) fails the member's own `typecheck` instead of hiding until a consumer builds it. Every member of this repo passes with it (STA-1605).
  
  What gen writes differently:
  
  - **Object and array defaults** are `withDefault(schema)(() => literal)`, a new `@stackra/validation` export (with the type `DefaultLiteral`): the literal is typed by the field's output, so a nested code stays its literal type, a record keeps its value type and a nested `Duration` may be its ISO 8601 text. Before, zod's overloads widened `"page"` to `string` (TS2769).
  - **`X$Check`** leaves out a model's computed getters and reads a generic shape (`ChangeBase<S>`) over `any` arguments (TS2344, TS2314). `Fields` and `InputFields` drop symbol keys such as MikroORM's `[OptionalProps]`.
  - **The `~defaults` brand** is no longer written for a model or a generic shape, and the entity files no longer list it (TS2741, TS2428).
  - **A driver-name field** whose port has no driver reaching the member is `z.string()` instead of `z.enum([])`, which refused every value.
  - **Wiring**: an authored `DriverRegistry` augmentation (a package stand-in naming every driver of its port) is not declared a second time (TS2717); a client entry's same-named driver variant no longer duplicates the neutral one (TS1117); a package's `./worker` driver is listed only in a Worker member's wiring, except a portable one its `./node` entry also exports (`TurnstileCaptchaVerifierDriver`, ADR 0127): the manifest records that entry as `node` (`@stackra/platform`'s is regenerated), and a service or app lists it from `@stackra/platform/node`, so a service injecting `CaptchaVerifier` keeps `turnstile` beside `memory`; an imported class keeps the name its import gives it (`MikroORM` from `@mikro-orm/postgresql`, TS2305). `Wiring.platform` admits `Container`, whose constructor is private.
  - **No module for a member off the container**: a member that does not declare `@stackra/container` gets no `module` class in its manifest, since gen writes it no `module.ts` (TS2307 in `.stackra/entry`).
  
  ### Driver names (manifest change)
  
  A port named after its member (`PlatformPushTransport` of `platform`, `RunwayProvider` of `runway`, `FiscalSigner` of `fiscal`) now also strips the rest of its name from a driver file's stem, as ADR 0263 names drivers by file prefix: `expo-push-transport.driver.ts` is `expo` (was `expo_push_transport`), `cloudflare-workers-provider.driver.ts` is `cloudflare_workers`, `cades-signer.driver.ts` is `cades`. These are the names the packages' own `DriverRegistry` stand-ins already used. A config that selected one of these drivers by its old long name selects it by the short name now; the committed manifests of `@stackra/platform`, `@stackra/runway` and `@stackra/fiscal` are regenerated. These three packages take a minor bump for it. An old name is no longer one of the port's drivers, so the container fails at boot naming the field, the value and the drivers, and never takes another driver in its place. A package that declares a port and the config field that selects its driver, but no driver of it (`@stackra/query`'s `QueueLeader`), now records that field in its manifest with no candidate: a host that lists another package's driver of the port selects it by that field and refuses a name that is none of its drivers, where before it took the only driver whatever the field said.
  
  Package schema fixes the new check found: `@stackra/analytics` destination `include` and `exclude` are optional, as `AnalyticsDestination` states (absent takes every event); `@stackra/panel`'s `pdfPage.heightMm` admits `undefined`; `@stackra/settings` stores a list of strings, as `SettingValue` allows; `@stackra/registry` states a catalogue action's `kind` and `dataClass`.
  
  Upgrading: run `stackra gen` and commit the regenerated manifests. A library member on the `library` preset now typechecks its generated files; fix what it reports in the source gen reads.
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
- d855108: A production watch for every member app (STA-3695, lifted from Tanel's launch watch). Uptime monitors only say a host
  answers; the watch is a read-only Playwright smoke against the live hosts that says the page works, every 15 minutes
  and after each deploy.
  
  - `@stackra/testing/e2e` adds the watch:
    - `prodWatchPreset`: the prod config, one project per locale, device and colour scheme (EN and AR, desktop and
      phone, light and dark).
    - `watchFaults`: page errors, first-party console errors, first-party 4xx and 5xx responses, broken images,
      horizontal overflow and empty headings.
    - `blockWrites`: every first-party write is answered in the browser, so production gets nothing.
    - `faultSignature` and `dedupeFaults`: one fault across variants is one alert, and a quieted fault none.
    - `appendFaults`: the findings file. `fileFaults` and `fileFindings` open one issue per fault, and a repeat comments
      on the open one.
    - `linearFaultTracker`: the Linear driver of the `FaultTracker` port.
  - `@stackra/runway` reads `observability.prodWatch` (`config`, `environments`, `everyMinutes`, `afterDeploy`):
    - `prodWatchPlan(root, environment)` is the watch of one environment, with `PROD_WATCH_DEFAULTS` filled in
      (production, every 15 minutes, after each deploy).
    - `prodWatchUnits` renders its systemd user timer and service.
    - The root JSON schema lists the block.
  - `@stackra/cli`: `stackra deploy` runs the watch once after a deploy of a watched environment. The watch files its own
    faults and never changes the deploy's exit code. The new `stackra prod-watch run --env <environment>` runs it now,
    and `stackra prod-watch units` prints the timer and the cron line.
  - `@stackra/infra-observability` accepts the same block, so a runway that declares a watch keeps its monitors.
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
- d114007: The mobile job (`runMobileJob`) now enforces ADR 0545 decision 6 (Apple guidelines 4.2.6 and 4.3 for white-label apps,
  STA-3734). A white-label variant is refused, once and before any checkout or write, with every problem listed and the
  ADR named:
  
  - under the platform's App Store account (`owner: "platform"`), always. `<store>/apple-guidelines.json` no longer
    unlocks it, `buildOnly` does not either, and the internal `APPLE_GUIDELINE_CHECKS` and `APPLE_GUIDELINE_RECORD`
    constants are gone. **Breaking for a product that built managed white-label iOS apps:** move those members to their
    own App Store Connect key, or to the product's picker app (a product app with no variant, which builds as before);
  - under the platform's Google Play account, while the new root runway setting
    `mobile.<app>.whiteLabel.platform.playMemberBinaries` is off (absent or `false`, the default);
  - under the scope's own accounts (`owner: "scope"`, not `buildOnly`): without the new `connections` port on
    `MobileJobRequest` (a `MobileConnectionLookup`, new `./node` types `MobileConnectionLookup` and
    `MobileConnectionFacts`; fail closed), while a Connection is not in the vault, while the App Store Connection names no
    Apple team or a team in the new `whiteLabel.platform.appleTeams` (or the app's own `identity.ios.team`), or no
    platform team is named; while the variant's new `member.legalName` is missing, or its new `listing.seller` and
    `listing.copyright` do not name it; and while a distinctness question has no answer in `listing.distinctness`. The
    questions are the new `whiteLabel.distinctness`, else `WHITE_LABEL_DISTINCTNESS_DEFAULTS` (new `./node` export:
    `name_and_brand`, `own_content`, `features`, `support_url`, `privacy_url`).
  
  The OS event `white_label.build.requested.v1` (`WhiteLabelBuildRequested`) takes optional `member` and `listing`, which
  `whiteLabelVariantOf` carries into the variant with blank parts dropped. The root runway JSON schema
  (`schema/root.json`) gains `whiteLabel.platform` and `whiteLabel.distinctness`. `WHITE_LABEL_PUBLISHING_WORDS` (new `.`
  export) is the console's mobile settings text on the choice (own accounts, the picker app or the installable web app),
  in English and Arabic. The Requirements Center gate (`requirements`) runs after these checks.
- fa3ae59: Create the Cloudflare queues, R2 buckets and KV namespaces a product's Worker members declare (STA-3856, plan gap G5).
  
  - `runway resources <plan|apply> <env> [--names]` reads `targets.cloudflare-workers.members`: a generated service's
    queues from gen's facts with the environment prefix, plus the dead letter queue of each consumed queue; its R2
    buckets (named by their `service.buckets` variable, else `<worker>-<binding>`); its KV namespaces (titled
    `<worker>-<binding>`); and a hand-written member's `wrangler.jsonc` queues, buckets and placeholder KV ids.
    `--names` prints the plan and calls nothing, `plan` compares with the account, `apply` creates only what is missing.
    It never deletes, and it refuses a KV title two namespaces share.
  - `apply` records the bucket names and namespace ids in `.stackra/runway/cloudflare-resources.<env>.json`;
    `cloudflareResourceEnvOf(root, env)` reads them back for the Workers deploy.
  - New exports: the `CloudflareResources` port, `CloudflareResourceKind`, `cloudflareResourcePlanOf` and its types from
    `.`; `CloudflareApiResourcesDriver`, `MemoryCloudflareResourcesDriver`, `provisionCloudflareResources` (the stage
    `stackra runway up` calls), `readCloudflareResourcePlan`, `writeCloudflareResourceIds`, `cloudflareResourceEnvOf`
    and `CLOUDFLARE_RESOURCES_FILE` from `./node`.
- 59bd64d: `stackra deploy` and `stackra promote` now ship to Compose (STA-3273, plan A16 and A17).
  
  - `ComposeProviderDriver` is the `compose` deploy provider. Run `stackra deploy --env <env>` on the Docker host, from
    a checkout of the commit. It exports the build folder, builds the image, runs `compose up` and records the commit in
    `deploys.jsonl`. It then checks the deploy: the environment must run that commit, and every replica of the member
    that serves the probe routes must answer `/healthz` and `/readyz` on its published port the way gen's probe routes
    do. `stackra promote --to <env>` builds the promoted commit again for that environment, since the image holds the
    environment's address. The commit it promotes is read from this host's record, so when staging and production run
    on different hosts, pass `--sha`. Rollback runs a recorded up's images again. A target with a region or a dedicated
    deployment is refused, and so is a target of any kind but `services` (such as `web: compose`).
  - With `secrets.sync: on-deploy`, `stackra deploy` syncs the services' secrets into Encore only when they ship to
    `encore-cloud`. A `compose` environment reads its secrets file on the host (`stackra runway compose secrets`).
  - `stackra runway compose export [--env <env>]` is the build-folder export as a CLI step. It writes
    `.stackra/build/app/` from every `services/` folder with a `package.json`, through gen's exporter, or writes nothing
    and names each refusal.
  - `compose` is a driven destination (`DRIVEN_TARGETS`). It has left `PLANNED_DESTINATIONS`, which is now empty, so
    `runway validate` no longer warns about it. A self-hosted environment still needs no region.
  - `composeUp` takes an optional `sha` and records it. `composeExport` and the `ComposeExporter` type are exported from
    `@stackra/runway/node`, beside the driver.
- 59bd64d: Compose on one host is the first self-hosted target (loop 1 step 10, STA-3273).
  
  `stackra runway compose build|render|secrets|smoke|up|down` builds the app image and runs one environment of it on a
  Docker host. Each environment has its own folder, `.stackra/deploy/compose/<env>/`, and its own Compose project.
  
  - `build` makes the image from the build folder, `.stackra/build/app/`:
    - It runs a frozen `pnpm install` of the locked production packages, in a run with no Docker socket and as the
      invoking user. The package store stays in the container, never in the image.
    - It builds the engine image from a read-only copy and pushes it to a throwaway loopback registry, so no container
      holds the Docker socket. The engine is pinned by SHA-256, and its telemetry is off.
    - It builds the app image in several stages. The image runs as a non-root user and has a health check on
      `/healthz`.
  - `render` writes `compose.yaml`, with every image pinned, and `roles.sql`. An `--image` given here or to `up` stays
    pinned until the next build.
  - `secrets` writes `secrets.env` with mode 0600, from the operator's environment. It refuses a name Runway or the
    runtime uses itself.
  - `smoke` boots the image with no network. Without its variables the image must refuse to start; with throwaway
    placeholders it must answer `/healthz`.
  - `up` smokes the image, then starts the services in order:
    1. Postgres;
    2. a one-off that makes the least-privilege app and migration roles, with the passwords passed only through psql's
       environment;
    3. the event queue;
    4. a one-off migration, run as the migration role;
    5. `infra.app.replicas` app containers, published on 127.0.0.1, read-only and non-root.
  
    It refuses a Postgres major change on existing data, and records each run so an earlier image can be run again.
  
  - `down` stops one environment's project only, and removes only its volumes and images.
  - `render` refuses an app whose crons never start the in-process scheduler.
  
  The pure planners are exported from `@stackra/runway`: `composeDeployOf`, `databaseRolesSqlOf`, `runtimeConfigOf`,
  `secretsFileOf`, `composeSecretNamesOf` and the two Dockerfile writers.
  
  `@stackra/scheduler` exports `startInProcessScheduler`, the cron timer of an always-on self-hosted target. It starts
  only under `STACKRA_SCHEDULER=in-process`. Each minute it ticks `SchedulerService`, whose lock and fire records let
  one replica through. `TickOptions.crons` now also takes a list of keys, and gen's `cron.ts` starts the timer with the
  member's own keys, so two members in one image never push each other's crons. It is proven on Postgres by an
  integration test that uses the Postgres queue store, not yet on Compose with a gen-built app.
  
  `@stackra/queue` exports `startInProcessQueueWorker`: under `STACKRA_QUEUE_WORKER=in-process`, which the Compose file
  sets when the group has a database, it works each queue in every replica, so stored jobs run on a host with no worker
  deployment. Gen's `queues.ts` starts it. The node entries of `@stackra/queue` and `@stackra/locking` now export their
  migrations (`CreateJobsMigration`, `AddJobFairnessMigration`, `ContractQueueTenancyMigration`,
  `CreateLockTokensMigration`).
  
  `@stackra/gen/node` exports the experimental `experimentalExportBuildFolder`, which writes the build folder:
  
  - the runtime folder's engine app, without links;
  - a lockfile subset of the workspace's, covering every transitive production package, checked against every member's
    `package.json`, with the workspace's overrides and patches;
  - the build facts (`stackra-build.json`);
  - a migrator that keeps `stackra db migrate`'s `schema_migrations` bookkeeping and applies the packages' migrations
    with the app's own, each under its timeout header;
  - the local tarball packages of an app made from packed tarballs, with the lockfile pointing at the copies.
  
  A run of a real two-service app on Compose fixed the rest of the path: gen binds the outbox's ports, `SchedulerService`
  and its stores; a consumed event mirror may share its producer's wire name in one process; each member keeps its own
  broker topic under a shared name; the roles SQL makes the packages' system-access role for the migration role; and the
  migrator gives the app role the migration role's rights. `SchedulerService` takes its tick lock from
  `@stackra/locking`, so a service that declares `@stackra/scheduler` now declares `@stackra/locking` too: `stackra gen`
  names it when it is missing (`generated_dependency_missing`), and `stackra new` adds it to a tenancy service.
  
  Each service member now runs in its own process: `compose build` builds one image per member (the engine's
  `--services` selection), and the Compose file runs each as `app-<member>` with `STACKRA_HOSTED_SERVICES` (only that
  member boots: `@stackra/app` exports `isHostedService`, and `createApp` answers a placeholder for an unhosted member)
  and `STACKRA_QUEUE_NAMESPACE` (`@stackra/queue`'s Postgres driver keeps each member's queue names apart). The CronJob
  name helpers moved to `@stackra/support`, so `@stackra/scheduler` no longer brings gen into an image, and the build
  folder's lockfile leaves out unreached optional peers that are test or build tools (vitest, vite, type packages),
  keeps every other one (a lazily imported runtime driver), reports what it left out, and refuses when the runtime code
  imports one it would leave out.
  
  Members are named by member key everywhere Runway sets something per member; the engine service name (which a member
  may adopt) only selects its build and keys service discovery. The hosted list fails closed: gen writes the member keys
  each image bundles into its server entry (`createApp`'s `bundle`), each image bakes in its member, and `@stackra/app`'s
  `checkHostedServices` refuses to start on a name the image does not bundle, or on an unset list on a self-hosted image
  of several members. An app of several members always runs one image per member: `--image <member>=<image>,…`,
  `pin.json` and `deploys.jsonl` keep every member's image, and `up --rollback previous|<at>` brings all of them back
  together. The engine image is pulled by the digest its push left. `up` refuses Postgres below 16.
  
  The migration role no longer has `CREATEROLE` or `ADMIN` on the system-access role: the roles one-off makes that role
  (`NOLOGIN`, no password) and grants it with `SET` only, refuses any other holder, and gen's engine copy of each package
  migration needs nothing more. An integration test runs the roles file and the migrator on Postgres and checks every
  right. The migrator refuses an unrun file at or below the applied version and moves bare queued jobs into their
  member's namespace. `@stackra/queue` adds `queue.0004_add_namespaced_reservation`: a reservation or dead-letter claim
  with no queue named keeps to its namespace. `@stackra/scheduler`'s tick lock is per member
  (`STACKRA_SCHEDULER_NAMESPACE`). The in-process queue worker pauses when its work returns with no error.
  
  The export refuses two services that declare one route (members built together share a host app), finds a
  subscription's topic through its own file and import, and follows npm aliases. Gen no longer puts model factories in
  the server wiring, which kept a production image from starting.
  
  The runtime folder's `tsconfig.json` now maps the engine's `~encore/*` folder, so an image whose service reads its
  auth data can start.
- 59bd64d: `stackra runway compose deploy <env>` ships Compose stacks to an SSH host (STA-3856, gap G1). A Compose stack is a
  server that cannot run on Workers, such as ZITADEL with its own Postgres 17 on the ops host.
  
  - The root runway declares the stacks under `targets.compose.hosts` and `targets.compose.stacks`. A host has an SSH
    alias, a folder and its own Docker networks. A stack has digest-pinned images, plain environment, secret names, named
    volumes, health checks, a tunnel route, a health timeout and how many revisions to keep.
  - With no switch, or with `--names`, it prints the names and touches nothing. `--apply` reads each secret name from the
    vault, stores the revision on the host, runs `docker compose up --wait` and records the revision. If the revision is
    not healthy, the previous one runs again. `--rollback` steps back one good revision.
  - A stack's `outputs` name a value a service writes once it runs, such as ZITADEL's first-instance token. After a
    healthy up, each output the vault does not hold yet is copied from its container into the vault by name
    (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN` for the identity stage), never printed. The result lists them.
  - A re-apply of an unchanged runway changes nothing. A secret value reaches the host only on the SSH session's standard
    input. It is never in an argument, a file Runway writes, or a log line.
  - New ports: `ComposeHost` (`ssh` and `memory` drivers), `VaultReader` (`infisical` and `memory`; the outputs go
    through the existing `VaultWriter`) and `TunnelIngress`
    (`report` and `memory`). `deployCompose(plan, deps)`, `rollbackCompose`, `composeStackPlanOf` and
    `composeStackPlansOf` are exported from `@stackra/runway/node` for `stackra runway up`.
- 66f4d11: Print the after-cutover checklist of a host or domain move (STA-3688).
  
  - `runway cutover checklist --from <old host> --to <new host> [--env <env>] [--summary <file>]` reads the root
    runway's `providers.oauth` (each external sign-in provider's callback path), the identity seed's redirect and
    post-logout URIs and Sign in with Apple, and every member manifest's webhook-receiving `integrations`, and prints
    each URL once with its old and new form and where to change it, plus the fixed steps: deploy the prep before the
    flip, create DNS early, list both host sets for Turnstile, the Stripe portal return link, and the CSP errors of tabs
    left open. `--summary "$GITHUB_STEP_SUMMARY"` writes it to the run summary too.
  - New exports: `cutoverChecklist`, `renderCutoverChecklist`, `CUTOVER_CONSOLES` and the types `CutoverChecklistItem`
    and `CutoverSources`.
  - Docs: a new "Moving an app to a new host" runbook that explains `state_not_found` after a move.
- caed5a9: `stackra deploy --env <environment>` runs the environment's Figentra Data step first (ADR 0544 decision 8, STA-3842).
  
  - Whenever the deploy ships services or Workers, each Figentra Data cluster that the root runway's
    `engine: figentra-data` resources name for the environment is a data target. It is planned against the live
    cluster, read only, and listed with the other targets: `<environment>/data/<cluster> → figentra-data`, then one
    line per change.
  - A data change is written only with `--confirm <project>-<environment>`, typed by the owner (`--confirm pay-staging`);
    any other value is a usage error. Without it, a plan with changes stops the deploy before any write, and the rest
    ships only when the data plan is empty. A refused plan writes and ships nothing, with or without `--confirm`. A
    deploy to an environment that declares an approval (production) proves it before any cluster is read.
  - The summary after a deploy starts with one line per data target, in the shape of the other targets:
    `<environment>/data/<cluster> <commit> <unchanged|applied|waiting|refused> (figentra-data: …)`.
  - A dry run plans the data targets first and exits 1 on a refused data plan. Without the cluster's admin URL it lists
    the declared databases, roles and extensions instead. A real deploy checks every data target before it reads any
    cluster, and refuses when the job lacks a cluster's admin URL or the Hyperdrive driver a declared configuration
    needs.
  - New exports: `dataTargetsOf`, `deployConfirmation` and the type `DataTarget` from `@stackra/runway`; `deployData`
    and the types `DeployDataOptions`, `DeployDataOutcome` and `DeployDataReport` from `@stackra/runway/node`.
    `runway data plan` prints the same lines as the deploy's data step.
- 1d4fa1d: Figentra Data (ADR 0544, proposed; STA-3616): Runway provisions a service's Postgres database on a self-hosted cluster
  run by Pigsty, from configuration. A cluster file (`DATA_CLUSTER_SCHEMA`, defaults in `DATA_DEFAULTS`) declares the
  servers, settings, extension allowlist, backups and maintenance window; a root runway resource with
  `engine: figentra-data` and a `data` block (`DATA_DATABASE_SCHEMA`) declares each database. New `runway data` actions
  plan, apply, drift, status, render (Pigsty inventory and OpenTofu inputs), import, rotate, archive, drop, migrate, seed,
  switchover, failover-plan, drill and restore-plan. New ports `DatabaseCluster`, `DatabaseProvisioner`,
  `HyperdriveConfigs` and `DatabaseBackups`, with `postgres`, `pigsty`, `pgbackrest`, `cloudflare-api`, `infisical` and
  memory drivers, and `runDatabaseProvisionerConformance` for driver authors. Passwords are generated in the job, sent
  to Postgres only as SCRAM verifiers and written blind to the vault; Hyperdrive caching is always off.
- dff2483: `stackra runway identity <plan|apply> <environment>` bootstraps the identity provider (self-hosted ZITADEL) from the
  root runway's `providers.zitadel.bootstrap` block (STA-3856, gap G2 of the identity staging plan).
  
  - `apply`, in a proved CI job, finds or creates the organisation and the project, each OIDC app (a `bff` is a
    confidential web client with a client secret, a `native` app a PKCE client), the admin machine user with its instance
    roles (`org_manager` by default) and personal access token, and the auth-events Actions v2 target with its event
    executions. A second run issues nothing; drifted callbacks and the events endpoint are brought in line, and an admin
    token that expires within 30 days is renewed. `--rotate` issues every secret again.
  - Every value the IdP issues goes into the vault by name, never into a log: the project id as
    `STACKRA_BEARER_AUDIENCE`, the client secret as `IDENTITY_BFF_CLIENT_SECRET`, the admin token as
    `IDENTITY_IDP_ADMIN_TOKEN` and the signing key as `IDENTITY_IDP_EVENTS_SIGNING_KEY` (each name can be changed). It is
    written to every `vault` location of the environments the instance serves. A consumer product's location lists only
    the names it needs, so a consuming product gets its copies in the same run. `--write` replaces the instance's
    `ref:identity.projectId.<instance>` values in `runway.yaml` with the project id.
  - The bootstrap token is read from `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`, and the vault through the `infisical` driver.
  - New exports: the `IdentityProviderAdmin` port, `identityApplyPlan`, `IDENTITY_BOOTSTRAP_SETTINGS` and the types
    `IdentityApplyPlan`, `IdentityAppSpec`, `IdentityAppLive` and `IdentityEventsSpec` from `@stackra/runway`; and
    `applyIdentity` (the stage `stackra runway up` calls), `writeIdentityAudience`, `ZitadelIdentityProviderAdminDriver`,
    `MemoryIdentityProviderAdminDriver` and the types `ApplyIdentityOptions` and `IdentityApplyOutcome` from
    `@stackra/runway/node`.
  - `@stackra/infra-identity` lets the `bootstrap` block through `providers.zitadel` unchecked.
- b4266e3: A service member's own `environments.<env>.destinations.services` is now checked and followed (ADR 0542 decision 2,
  STA-3559). `runway validate` and `stackra validate --repository` refuse a name that is not a service destination with
  a driver (`checkServiceDestinations`; a misspelt `cloudfare-workers` used to make gen write nothing and the deploy skip
  the service, silently), and refuse a `cloudflare-workers` line whose service the root's
  `targets.cloudflare-workers.members` does not list by key or path, since no deploy would ship it. An own `compose` line
  is a warning, as the root's is (`plannedServiceDestinations`). The secret sync follows the member's own destination
  too: a service a member sends to Workers hands its secret names to the Workers provider while the root still sends the
  rest to Encore, and the generated gateway's names stay with the services that make the Encore app.
- 6b7072c: A service member's `runway.yaml` may now send that service somewhere other than the root's services destination, one
  environment at a time: `environments.<env>.destinations.services` (ADR 0542 decision 2, STA-3559). A repository can
  then run some services on Cloudflare Workers and keep the rest where the root sends them. Before, gen already read a
  member's own destination, and the root schema's text said a member may override its own, but the service schema
  refused the key, so `runway validate` failed on the only way to do it. The block is closed: only `services`, a
  non-empty destination name. `runway show --resolved --member` shows the member's choice as its `destination`, marked
  `member`, over the root's line in that environment only. A Workers service still ships only with its
  `targets.cloudflare-workers.members` entry in the root runway.
- 48f64bb: The mobile job (`runMobileJob`) now has a Requirements Center gate (ADR 0545 open question 3, STA-3735). A white-label
  build under a scope's own store account (`owner: "scope"`) takes a new optional `requirements` on `MobileJobRequest`, a
  `MobileRequirementsGate` (new `./node` types `MobileRequirementsGate` and `MobileMissingRequirement`) that answers which
  required items of the scope are not done for a store. Before any checkout or write the job asks it for each own-account
  store and, if any item is open, refuses once with `RunwayUnresolvedError`, listing each store's items as `title (id)` and
  pointing the member at the console's Requirements Center (`/requirements`). With no gate the job refuses too (fail
  closed), so a caller that publishes a scope's own branded app must pass `requirements`. A `buildOnly` run is gated too, so no
  own-account binary is built while items are open; a build without a variant and a platform-owned account never ask
  the gate. Runway does not depend on `@stackra/requirements`; it
  provides the gate structurally.
- 91075e4: Resolve a Workers member's Secrets Store names per environment (STA-3796).
  
  - A `service.secretsStore.secrets` store name may carry `{environment}`: `billing_{environment}_stripe_key` binds
    `billing_staging_stripe_key` in staging and `billing_production_stripe_key` in production.
  - `service.secretsStore.environments.<env>.secrets` renames a binding in one environment only. It may only rename a
    binding `secretsStore.secrets` lists, so every environment binds the same secrets.
  - A map with neither binds as written in every environment, as before.
  - `runway validate` fails when production would bind a store name whose `_`-separated parts name `dev`, `preview` or
    `staging`, and suggests the `{environment}` form.
  - `runway secrets store-check --environment <env>` requires that environment's names. Without it, a member whose names
    vary is required once per deployed environment, and a missing line names the environment.
  - New exports: `secretsStoreNamesOf`, `checkSecretsStoreEnvironments` and the type `SecretsStoreBinding`.
    `secretsStoreRequirementsOf` takes an optional environment, and `SecretsStoreRequirement` an optional `environment`.
- e945ca2: Runway provisions the self-hosted vault from `runway.yaml`, so nobody creates a vault project, folder or key by hand
  (STA-3858, ADR 0525 amendment of 2026-12-09).
  
  - A new `vault` section in the root runway names the project, the vault environment per runway environment
    (`production` → `prod` by default), extra folders, the machine identities and their roles, and each secret's source:
    `generate: <format>` (made once) or `from: { project, path }` (copied from the product that owns it).
  - A `scope: platform` secret has one owner product and is copied into each of its `consumers`.
  - `runway vault ensure <env>` creates the project (trying slugs the vault accepts), the environment, the folders and
    the identity memberships. `/runtime`, `/runtime/data`, `/runtime/deploy`, one folder per Worker member and each
    Figentra Data migrator folder are always created.
  - `runway secrets ensure <env>` creates every missing declared secret and copies shared ones. It also copies each
    secret a Worker member binds through the Secrets Store into the store under its store name. It never overwrites,
    never deletes and never prints a value. `--names` lists what either command would create.
  - Generator formats: `random-32`, `hmac-key`, `rotation-slot`, `key-set`, `key-id`, `password` and `literal`, in one
    registry (`SECRET_GENERATORS`).
  - `stackra deploy --env <env>` runs the vault stage before the data step whenever services or Workers ship. A copy
    still blocked (its owner has not made it) stops the deploy before anything ships. A dry run lists the vault lines
    first.
  - New exports from `@stackra/runway`: the ports `VaultProvisioner` and `SecretsStore`, `SecretFormat`,
    `SECRET_GENERATORS`, `VAULT_DEFAULTS`, `generateSecret`, `defaultGeneratorContext`, `vaultLayoutOf`,
    `provisionVault`, `ensureGeneratedSecrets` and `vaultChangeLine`, and their types.
  - New exports from `@stackra/runway/node`: the drivers `InfisicalVaultProvisionerDriver`, `MemoryVaultProvisionerDriver`,
    `CloudflareSecretsStoreDriver` and `MemorySecretsStoreDriver`, plus `vaultPortsOf`, `deployVault` (the stage
    `stackra runway up` calls) and the types `DeployVaultOptions` and `DeployVaultReport`.
- 7996edf: A whole Stackra app can now ship as one Cloudflare Worker into a Workers for Platforms dispatch namespace (ADR 0542
  amendment of 2026-12-08). `@stackra/app/worker` adds `createWorkerBundle`, the app router that serves every service's
  generated Workers entry from one script: mounts by path prefix, queues by consumer, crons by expression, and calls to
  `https://<service>.stackra.internal` answered in process with no network hop. Runway adds the `cloudflare-wfp`
  destination: it merges the services' facts (`mergeWorkerBuildFacts`), writes the bundle entry, bundles it with
  wrangler and uploads it through the Workers for Platforms API as a user Worker named and tagged by app and tenant
  (`targets.cloudflare-wfp` names the namespace, ids, bindings, the outbound hook to the platform's gateway and the tick
  route the crons run from). A deploy or a removal refuses a live script whose tags name another app, environment or
  tenant (`wfpOwnerIssuesOf`), so a script name collision never replaces another tenant's Worker. A deploy whose bundle
  hash is live uploads nothing; a dry run checks and builds but uploads
  nothing. The `WorkersForPlatforms` port has a Cloudflare API driver and a memory driver for tests. Gen writes the
  Workers target for an environment that sends its services to `cloudflare-wfp`. The CLI adds
  `stackra runway wfp:bundle` (build the bundle with no account) and `stackra runway wfp:remove` (remove the app's user
  Worker, `--dry-run` to print only).
- 3b38a38: The Workers provider ships the product's API gateway (STA-3827). With a `gateway` host in the environment (or any
  private service), `targets.cloudflare-workers` gains a `gateway` member: its module is written by the injected
  `exportGateway` (gen) from every routed service's facts (`gatewayPlanOf`), its deploy config is rendered by Runway
  (`renderGatewayConfig`: the name from `gateway.name`, one service binding per routed service to that environment's
  Worker, `CF_VERSION_METADATA`, the API host as a Custom Domain), and it ships first, then the services. A new routed
  service ships before the gateway (its binding needs the Worker) and is smoked through it once it serves. A private
  service is smoked through the gateway under its mount (`https://api.<host>/<key>/healthz` and `/readyz`), the gateway
  at its aggregated `/healthz`. A rollback to a record from before the gateway leaves the gateway as it is. Workers facts
  gain `routes` (read as none when absent). New: `gatewayPlanOf`, `gatewayBindingOf`, `gatewayWorkerNameOf`,
  `renderGatewayConfig`, `GatewayPlan` and `GatewayExporter`.
- f921977: Services on the Workers target are private behind the product's API gateway (STA-3827, owner ruling of 9 Dec 2026:
  "API gateway handles all, no direct service call"). A `services` member of `targets.cloudflare-workers` keeps no public
  hostname: `runway validate` and the Workers provider's plan and apply refuse its `customDomains` (its own, an
  environment's or the target's `defaults`), `workersDev: true` and `previewUrls: true`, and a private member is rendered
  with `workers_dev` and `preview_urls` off. The escape hatch is `public: true` with a `publicReason`. New: the
  `targets.cloudflare-workers.gateway` block (`WORKER_GATEWAY_SETTINGS_SCHEMA`: `enabled`, on by default; `name`; `routes`,
  every generated service at `/<key>` by default, the default mount of Workers for Platforms bundle mode too; and the
  gateway's operational settings per environment), `checkWorkersGateway`, `gatewayRoutesOf`, `isPrivateWorkerMember`,
  `WORKER_GATEWAY` and `GATEWAY_MOUNT_PATTERN`. Rollback, current and verify skip the check, so a runway written before
  the gateway can still be rolled back.
  
  **Migration.** A runway whose service members carry `customDomains` fails `runway validate` with the fix in the message:
  move the API host to the gateway (`gateway.environments.<env>.customDomains: [api.<product>.<zone>]`), remove each
  service's `customDomains`, and reach the service at `https://api.<product>.<zone>/<key>/…`. A service that must keep its
  own host (a provider that cannot follow a move) says `public: true` with a `publicReason`. The old per-service Custom
  Domains stay attached until the owner detaches them in Cloudflare and removes their DNS records (an owner step: Runway
  never deletes a domain). The gateway Worker itself ships in the next STA-3827 release.
- f4efc7c: Check a vault to Cloudflare Secrets Store sync before it runs (STA-3698).
  
  - `runway secrets store-check [--names <file>]` reads the store secrets every Worker member binds
    (`service.secretsStore.secrets`) and the vault folder's names, checks every name against `^[a-z0-9_]+$`, checks that
    every required store secret is in the vault, prints one line per offending name (names only, never a value) and
    exits 1 on any finding, so the sync that follows never starts. A `targets.cloudflare-workers` block that does not
    parse fails the check too, naming each fault's path, so it never passes with no required secret read.
  - A `service.secretsStore.secrets` store name in `runway.yaml` must match the same rule; `runway validate` names a
    trailing dot, a hyphen or an upper-case letter.
  - New exports from `@stackra/runway`: `checkSecretsStoreSync`, `secretsStoreSyncLines`, `secretsStoreRequirementsOf`,
    `SECRETS_STORE_NAME_PATTERN`, `SECRETS_STORE_NAME_RULE` and the types `SecretsStoreRequirement` and
    `SecretsStoreSyncReport`.
- 74087a7: The root runway can declare service-level objectives (STA-2854, ADR 0184 decision 3): `observability.slos.objectives` lists, per service, an availability target, a latency target (percent of requests within `thresholdMs`, a bucket bound of `http.server.request.duration`) or both, over `slos.windowDays` (7 to 90, default 30). `observabilityPlan` now returns `slos.windowDays`, `slos.objectives` and `slos.burnRateAlerts`: the four multi-window, multi-burn-rate alerts of the Google SRE workbook per objective (page at 14.4x over 1h/5m and 6x over 6h/30m, ticket at 3x over 1d/2h and 1x over 3d/6h for 30 days, scaled to the window), and refuses an objective of an unknown service, one listed twice or an off-bucket threshold. The new `prometheusSloRules(plan, options?)` renders them as a Prometheus rule file for the LGTM stack (recording rules `slo:sli_error:ratio_rate<window>` and `SloErrorBudgetBurn` alerts with `severity`, both windows and the runbook link); `promtool test rules` on a real Prometheus proves them in the package's integration tests. `observabilityStack(plan).outputs` adds `slos`. The runway schema (`schema/root.json`) accepts the two new keys. A runbook for the alert is in the docs (`runbooks/slo-burn-rate`).
  
  Breaking only for code that builds an `ObservabilityPlan` by hand: `slos` now also needs `windowDays`, `objectives` and `burnRateAlerts`.
- fd69880: Store screenshots from a mock API, in light and dark (STA-3702, first part).
  
  - `startStoreMockApi({ fixtures })` (`@stackra/runway/node`) serves the app's fixture data (`assets/store/<app>/mock-api.json`,
    one answer per `METHOD /path`) on the runner's loopback, so store screenshots never need a live account. A request no
    fixture answers gets 404 and is listed in `misses`.
  - The store-screenshot capture job captures each locale in every appearance (`appearances`, light and dark by default,
    through `xcrun simctl ui <device> appearance`). Light keeps brand-kit's path (`<outDir>/<app>/<locale>/<screen>.png`);
    dark lands in `<outDir>/<app>/<locale>/dark/<screen>.png`. Pass `appearances: ["light"]` for the old single pass.
- 4157792: Worker deploys pass every declared non-secret config value and retry transient platform errors (STA-3696).
  
  - The Cloudflare Workers provider passes the member runway's `environments.<env>.vars` (a literal as written, a `ref:`
    value from the job's environment) and the target entry's `vars` at upload. A `vars` name with no value now stops the
    deploy before anything ships, naming it; a var where empty is a real value moves to the new `optionalVars` list
    (`REGISTRY_READ_ONLY` in this repository's root runway). A required `config` name of the member's manifest that no
    var, secret or store binding passes is printed as a warning.
  - Every wrangler command retries a transient platform failure (`TRANSIENT_PLATFORM_ERRORS`: "listing containers
    failed", 5xx answers, internal errors, rate limiting, dropped connections) up to twice with backoff (`retryDelaysMs`,
    5 and 15 seconds), logging each retry with its reason; other failures are not retried and keep wrangler's message.
  - New exports: `transientReasonOf`, `TRANSIENT_PLATFORM_ERRORS` and the type `TransientPlatformError`.
  - A member runway var whose value is the bare `from-port` (the member's own dev origin) is refused outside dev, as a
    build refuses it, instead of being uploaded as the literal text `from-port`.

### Patch Changes

- 79db420: `app:mobile` members are built by `stackra build --product` and shipped through Runway's store workflow (STA-3665). A
  root runway mobile entry may name `member: apps/<name>` instead of a `template` line (exactly one of the two; a member
  entry lists no `packages`). The mobile job packs the member into `.stackra/mobile/<app>` with `pnpm pack`
  (`checkoutMember`, so `workspace:` and `catalog:` versions become exact), commits it, writes the Expo config and
  `eas.json` there from the entry, and starts the EAS build; the member's own folder is never written. A dry run writes
  the checkout and records the EAS build without starting it. The build manifest and the CLI report name the member, a
  runway that names no line needs no `--scope`, and the store workflow builds from the same folder. In a product,
  `stackra new app:mobile <name>` adds the `mobile.<name>` entry to the root runway, keeping its comments. A product with
  no mobile member is unchanged.
- 7345f08: `EventPublisher` now has a config selector, `outbox.publisher` (`broker` by default, or `inbox`), so `stackra gen` no longer refuses a service on `@stackra/outbox` sent to `cloudflare-workers` with `worker_driver_not_loadable outbox.EventPublisher` (STA-3846). Before, the port had no config field to select a driver, so gen could not tell which of `broker` and the Node-only `inbox` a Worker would run. Now the Workers wiring lists `broker` under the selector: the relay's minute Cron Trigger publishes each due outbox row through it to Cloudflare Queues (`queue.broker.driver: cloudflare_queues`), with the event id as the message id, and a failed send leaves the row in the outbox for its backoff. A Workers environment that selects `inbox` is refused. The Workers preset (`WORKERS_SERVICE_CONFIG`) now sets `outbox.publisher: broker`. On the engine, a service that sets nothing publishes through `broker` too, which carries events only once `queue.broker.driver` names a real carrier (`topic`, `valkey`, `cloudflare_queues`): its default, `memory`, is an in-process broker no inbox hears, so gen refuses that pair in a deployed environment and warns of it in dev (`outbox_broker_in_memory`). Set `outbox.publisher: inbox` in runway for a single process that delivers only to its own inbox.
- 78766ae: `runway data` reads its vault environment from the root runway's `vault` section alone, as its contract says
  (STA-3858). It used to build the whole vault layout from the unparsed file, and since the tenant root key ring step
  (STA-3856) that layout also reads the root's `environments`, so a file or caller without them failed with
  `Cannot read properties of undefined`. The layout and the data step now share `vaultEnvironmentOf`, so they still name
  the same vault environment.
- 12b5b1e: The `runway data` step writes the Figentra Data logins into the vault environment `vaultLayoutOf` gives, the way
  `runway identity apply` already does: `production` is `prod` and `preview` shares `staging`, where `runway vault ensure`
  made the folders (STA-3858). Before, the data step used the runway environment's own name, so a production run wrote the
  database secrets to a vault environment `production` that nothing creates, and the Workers read `prod`. The plan lines and
  the migrator URL's hint name the same place. `readDataDeclaration` answers `vaultEnvironment` (from the parsed root runway
  `deployData` hands it, or from the `vault` section of `runway.yaml`, which it checks), `DataDeclaration` carries it, and
  `dataSpecsOf` takes it as an optional fourth argument. A root runway without a `vault` section keeps the runway
  environment's name, so nothing changes for it.
- 6de7369: `runway identity apply` writes into the vault environments the root runway's `vault` section lays out
  (`vaultLayoutOf`, STA-3858), so a production run writes to `prod` and preview shares `staging`, where
  `runway vault ensure` made the folders. Every issued value goes to this product's own `/runtime`. `bootstrap.vault`
  entries now name another product's folder as `{ project, path, names }` and never a vault environment; the
  `<project>/<environment>:/<path>` strings are gone (STA-3856).
- dc7315a: `runway secrets ensure` makes the tenant root key ring that `@stackra/tenancy`'s `secret` KeyProvider reads (ADR 0188,
  amendment of 2026-12-08), so it is not an owner step (STA-3856). An environment needs the ring when its root
  `defaults.service.config` selects `tenancy.tenant_keys.driver: secret`, or when a Worker binds `STACKRA_TENANT_ROOT_KEYS`.
  That environment gets a `tenant-root-keys` secret (`r1:<32 random bytes, base64url>`) under the name `rootKeysSecret`
  gives. It is made once in the vault and copied into the Secrets Store, and it is never printed or made again.
- c3f4c2e: The `cloudflare-workers` provider now deploys a Worker that does not exist yet (STA-3722). Before anything ships it
  looks each member's Worker up (`wrangler deployments status`, Cloudflare's code 10007 when there is none); a missing
  Worker goes out through `wrangler deploy` at 100%, which creates it and attaches its Custom Domains, and is then smoked,
  instead of failing on `wrangler versions upload` ("You cannot upload a new version of a Worker that does not yet
  exist"). Later deploys keep the 0% stage, smoke and promotion. It also resolves each Custom Domain in public DNS first
  and refuses, naming the record the owner must change, a domain that is a CNAME to another host (wrangler would replace
  it without asking) and a domain with no record on a Worker that exists (a version upload attaches no Custom Domain, so
  its smoke could never pass). A member that declares Custom Domains must smoke only hosts among them. Runway reads DNS
  only and never changes a record.
- 256d144: Bring your own store accounts for member apps (STA-3666). `@stackra/infra-mobile` adds the two Connection kinds ADR
  0439 names: `AppStoreConnectConnection` (key id, issuer id, and the private key as the secret `ASC_API_PRIVATE_KEY`)
  and `GooglePlayConnection` (service account e-mail, key id, and the private key as the secret
  `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`), with their Integrations under `app_stores`. Each `check()` proves the key against
  the store API before the connection store keeps it, and `findApp` says whether the account holds an app.
  `storeConnectionsOf` reads the running scope's connections, and `startScopeMobileJob` (`./node`) is the job a tenant
  starts: it builds under the scope's own accounts, falls back to the platform's only when allowed, and refuses an
  own-accounts job without them, or after one is revoked. Runway's white-label event and variant carry the tenant's own
  EAS project (`eas.project`, `slug`, `owner`), which the build's Expo config uses instead of the entry's.
  `@stackra/integrations`'s `ConnectionFields` leaves out read-only members (a getter such as a store-account
  connection's `store`), so `connect` and `makeConnection` ask only for the fields a connect form fills.
- f18c259: `stackra create --target workers` makes an app gen accepts again when a service installs `@stackra/tenancy`
  (STA-3671). Runway's new `WORKERS_PACKAGE_PRESETS` holds the Workers presets that apply only to a service that installs
  a package: for `@stackra/tenancy`, `tenancy.tenant_keys` on the `secret` KeyProvider and the `postgres` store, and the
  root key secret `STACKRA_TENANT_ROOT_KEYS`. `create --target workers` writes that config into every environment and a
  `secretsStore` block on the service's member (`<SERVICE>_SECRETS_STORE_ID`, one store secret per environment), so gen
  no longer refuses the new app with `worker_driver_not_loadable`. In dev on local workerd, `stackra dev` generates a dev
  root key once (kept in `.stackra/dev-secrets.json`) and hands it to the Worker in `.dev.vars`, and `@stackra/app/worker`
  reads a plain string binding for a Secrets Store ref on a developer machine only (`STACKRA_WORKER_PLATFORM=local`).
- f30737a: A new Workers app's first signed-in call now answers under `stackra dev` on local workerd with the default PGlite
  (STA-3793). Two gaps are closed:
  
  - **No dev scope or owner.** `stackra dev` writes a dev run marker (`STACKRA_WORKER_DEV_RUN`) into the local
    `.dev.vars`. It names the dev database: `pglite`, `postgres` or `none`. `workerDevRun` of `@stackra/app/worker`
    answers only when three things hold: the marker, the local developer-machine platform and the `dev` environment.
    Only then does the generated Workers boot seed the dev owner the engine boot seeds in dev: the scope root, the dev
    scope or dev tenant and the owner snapshot, inside one `hyperdriveInvocation`. The engine boot and the Workers boot
    now share these lines (`devOwnerBootLines`). The module seeders run in Node instead: `stackra dev` runs
    `stackra db seed --profile minimal --env dev` over the direct URL after the migrations, because the seed list
    imports `./testing` entries that no Worker bundle may carry. Runway refuses the marker as a deployed var or secret
    (`WORKER_RESERVED_VARIABLES`), so a deployed Worker never seeds.
  - **PGlite stalled the request.** PGlite serves one Postgres session. A `requiresNew` transaction inside a running one,
    such as the IAM policy snapshot store's, opened a second connection that waited on the first forever. With the
    marker set to `pglite`, the boot connects `HyperdriveDatabaseDriver` with the new `singleSession` option. That gives
    one connection per invocation. A nested `requiresNew` in `runTransaction` and `CrudService` then runs as a savepoint
    of the running transaction (`SHARED_SESSIONS`, `runInSharedSession`), and the caller's `app.*` settings are put back
    after it. Deployed databases keep their own `requiresNew` connection.
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ef71f40]
- Updated dependencies [999fbe2]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/console@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/app@0.36.1

## 0.36.0

### Patch Changes

- fe51682: `runway principals --apply` now renews a caller's key without `--rotate` when its account has no key or its key expires
  within 30 days (`SERVICE_PRINCIPAL_SETTINGS.renewWithinDays`, at most half the key life), so a scheduled run keeps
  keys from running out and a run that stopped before issuing a key is mended by the next one (STA-3586). The
  `ServiceAccounts` port gains `keyExpiry(userId)`, the latest expiry of an account's keys (dates only, never key
  material), in the ZITADEL and memory drivers. A key issued but not written into the Worker now stops the run naming
  `--rotate`, since the account then holds a key the Worker lacks.
- Updated dependencies [cb6eb77]
- Updated dependencies [b9a59f8]
  - @stackra/app@0.36.0
  - @stackra/config@0.36.0
  - @stackra/console@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 7ebd2cf: A service's compiled migrations are committed, and an Encore deploy applies exactly the committed SQL (STA-2788). `stackra gen` still writes `.stackra/migrations/*.sql` and the Encore copy in `stackra-encore/<member>/migrations/`, but both are now committed output, like `stackra.manifest.json`: `stackra gen --check` fails on a changed, missing or leftover file, a write run removes leftovers in both folders, and a manifests pass no longer deletes them. Runway's Encore Cloud deploy ships those files as the source commit holds them and refuses a working tree whose gen wrote different, extra or missing SQL, so the SQL a pull request shows (and Squawk lints) is the SQL Encore runs. `stackra db migrate` holds a release to the same rule: on preview, staging and production, inside a git checkout whose `.stackra/migrations` differs from the commit (a changed, staged, deleted, untracked or ignored `.sql` file), it refuses with exit 1 before it connects; dev and test apply the stream as gen wrote it, and outside a checkout the shipped stream applies. To adopt: stop ignoring `**/.stackra/migrations/` and `**/stackra-encore/*/migrations/` in `.gitignore` (see Stackra's own), run `stackra gen` in every service and commit the compiled migrations before the next deploy; until then the deploy refuses.
  
  A package with migrations of its own also commits and ships their compiled SQL, `src/node/database/compiled-migrations/<module>_<NNNN>_<stem>[_<step>].{up,down}.sql`, each step byte for byte as a host service's stream holds it, checked by `stackra gen --check` the same way. A host's gen refuses a declared package installed from a registry whose shipped SQL differs from what its migrations compile to in the host (`migration_package_drift`), so the SQL a host applies is the SQL the package committed and Squawk linted; a package that ships no such folder (an earlier version) is compiled as before.
  
  `stackra validate --repository` accepts `tools/scripts/squawk-baseline.jsonc` as JSONC (`MUST_STAY_JSONC`): its reader, the Quality Gate's dependency-free `squawk-baseline.mjs`, has no YAML parser.
- a3bb49a: Deploy images are scanned, described by an SBOM and signed (ADR 0174, STA-609). `runway image:publish` (`publishImage`)
  builds the generated Encore app as one image with `encore build docker` from its deploy commit, refuses it before the
  push when Trivy finds a critical vulnerability with a released fix, pushes it, writes a syft CycloneDX SBOM, signs and
  attests the registry's digest with cosign (keyless with the job's GitHub OIDC identity, or a KMS key for an air-gapped
  signer, with no transparency log unless a private Sigstore's `--signing-config` is named) and verifies both, then writes
  `runway-image-<name>.json`. `runway image:verify` (`verifyImage`) is the check a deploy runs first; it refuses a tag,
  pins a keyless signature to Runway's workflow at a commit, `runway-v<n>` tag or Stackra's main and to the caller's ref
  (`--ref`, default `refs/heads/main`), and checks a KMS signature with no Sigstore service unless `--trusted-root` is
  named. The reusable workflow `runway-image.yml` runs the step in a deploy or release job.
  Each architecture is tagged `<image>:<sha>-<arch>`; the digest is what is signed and pinned. A keyless signature
  publishes the caller repository, its ref, the commit SHA, the run URL and the repository's visibility to the public
  Rekor log; a private repository that must not disclose them signs with a KMS key or its own Sigstore.
  New exports: `RunwayImageRejectedError` and `ImageStep` from `.`; `publishImage`, `verifyImage`,
  `IMAGE_SUPPLY_CHAIN_SETTINGS` and the `ImagePublishRequest`, `ImagePublication`, `ImageVerifyRequest` and `ImageTrust`
  types from `./node`. `EncoreDeployTree` also answers the checkout folder (`dir`).
- 901e269: Runway now provisions the identity each calling service uses for service-to-service calls (STA-3586).
  
  `@stackra/runway`: a `service_principal` resource in the root `runway.yaml` names a calling service (`key`,
  `<product>.<member>`), its `svc_` public `id` (the one OS access grants name), an optional tenant (`scopeId`) and, when
  a member of this repository calls with it, that member (`caller`). A service member accepts calls from a principal by
  naming it in its `uses`. The new `runway principals <env>` command prints the plan anywhere. With `--apply`, in a CI
  job only, it creates each caller's ZITADEL service account, writes a new account's key file as the caller's Worker
  secret (`IDENTITY_SERVICE_ACCOUNT_KEY`, or the name its `identity.service_tokens.keySecret` gives), and prints each
  receiving member's `identity.service_principals` rows; `--write` puts them in its `runway.yaml`, where
  `ConfigServicePrincipalsDriver` reads them. An existing account keeps its key unless `--rotate` is given. New: the
  `ServiceAccounts` port with `ZitadelServiceAccountsDriver` and `MemoryServiceAccountsDriver`, the
  `WranglerWorkerSecretsDriver` of the `VaultWriter` port, `servicePrincipalPlan`, `servicePrincipalRowsOf`,
  `serviceAccountNameOf`, `provisionServicePrincipals`, `writeServicePrincipalRows` and `SERVICE_PRINCIPAL_SETTINGS`. No
  key file is ever printed or written to disk.
  
  `@stackra/infra-aws-runtime`: the runtime plan skips a `service_principal` resource. It is an identity, not an AWS
  resource, so it plans nothing and costs nothing.
- 8e0fd54: Declare the Cloudflare Workers service target of ADR 0542 (STA-3397). Each package that owns a port gains a `./worker`
  entry with its Workers driver: `cloudflare_queues` for the broker publisher and the queue (`@stackra/queue/worker`, with
  `consumeJobBatch`), `hyperdrive` for the database (`@stackra/database/worker`, with `hyperdriveInvocation`),
  `durable_object` for locks, cache and realtime (with the `LockObject`, `CacheObject` and `RealtimeRoomObject` classes),
  `r2` for the filesystem, the event consumer and one-pass relay (`@stackra/outbox/worker`) and the Cron Trigger dispatch
  (`@stackra/scheduler/worker`). `@stackra/app/worker` adds `createWorkerService` with its router, call answer and env
  resolution; gen adds the Workers emitters and `MemberIR.workers`; Runway adds the Workers build facts and service
  settings schemas, `renderWorkerBindings` and `workerServiceSteps`; `Driver(Port, { runtimes })` lets a `./node` driver
  declare it also runs on Workers. New config keys carry defaults (`queue.broker.cloudflareQueues`,
  `database.hyperdrive`, `locking.durableObject`, `cache.durableObject`, `realtime.durableObject`, `filesystem.r2`,
  `scheduler.workers`), and the shared conformance suites (`runBrokerPublisherConformance`, `runScheduleConformance`,
  `runLockConformance`, `runCacheConformance`, `runRealtimeDriverConformance`, `runDatabaseConformance`,
  `runFileSystemConformance`) are declared in each `./testing` entry. The new functions and drivers are contract
  declarations that throw until their lanes fill them; nothing selects them by default, so the engine target behaves as
  before.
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

- 16e6993: A fresh app from `stackra create` now passes its own agent, region and runway commands (STA-3462, the CLI 0.34.0
  test report's R5, R6, R8, R9, R14 and R15).
  
  - `stackra agents sync` and `stackra agents check` accept a `CLAUDE.md` that only imports `AGENTS.md`, as the
    starter's documented one does, instead of calling it a conflict. `stackra create` runs the agent sync once when the
    starter carries an `.agents/` source, so the links a starter tarball cannot hold (`.claude/hooks/guard.mjs`) exist
    and the app passes `stackra agents check` as created.
  - `stackra create` asks where staging and production run only when the root runway has something to place. With the
    minimal profile (staging and production still commented out) it asks nothing, warns that an explicit `--region`
    placed nothing, and leaves the region out of the `--json` result.
  - `runway status`, `runway env orphans`, `runway env check --values` and a deploy's workflow dispatches refuse a root
    runway with no `providers.github` in one line ("runway.yaml names no providers.github repository") instead of a
    TypeError.
  - `stackra add` reads the registry's version rows (`{ version, publishedAt, deprecated }`) as version strings, and an
    answer it cannot read is one line naming the field, not the raw schema issue list.
  - `--version` answers on every command, also when the command's own required argument is missing
    (`stackra create --version`).
  - A starter `.tgz` made with macOS tar is read: its AppleDouble `._*` entries are skipped, and a file with no top
    folder is refused with the one-folder shape a `.tgz` must have.
- 4e996d1: A service's runway queue settings now reach its generated Encore subscriptions (STA-2050). Each queue's subscription
  gets an `ackDeadline` equal to the largest `visibilityTimeoutSeconds` any environment of the service's `runway.yaml`
  gives the queue, so a job that runs longer than 30 seconds is no longer handed to a second worker. A `dlq: false` on a
  job queue is the new warning `queue_dlq_unsupported`, since Encore always dead-letters a message once its retries run
  out. Discovery fills the new `MemberIR.queueSettings`, and `QueueSettings` is exported. Runway's service environment
  schema documents that a queue's settings size the Encore subscription its jobs ride.
- 8e0fd54: Join the seven Workers lanes into one target and close the gaps between them (ADR 0542, STA-3397).
  
  `@stackra/app/worker`: readiness on Workers uses the same single-flight, cached round as the engine (`readinessOf`), so
  `/readyz` answers the bare `ready` or `not_ready` body and a newly down indicator is reported once as a `NotReadyError`.
  A queue batch finds its handler by its exact name or by the name after the per-environment prefix Runway deploys the
  queue under (`{environment}-` by default), so staging and production queues reach their handlers without a separate
  entry per environment. The entry also exports `RequestGuard`, `CorsConfig`, `HttpConfig` and `VisitorConfig`, so a
  Worker never imports the Node-only `./server` entry for them.
  
  `@stackra/gen`: the Workers entry embeds the scheduler planner's Cron Trigger plan as it is (`cronTriggerPlanOf`) and
  hands every named minute task to `dispatchScheduled`, each a step of its own after the tick. A new `sweep` task runs the
  queue's overdue-job sweep (`publishDueJobs`) for every service that runs `@stackra/queue`, after the outbox relay, so a
  failed relay never holds the sweep back and no job is stranded without a message.
  
  `@stackra/queue`: the engine's work loop keeps beating its heartbeat while an attempt runs through the shared job
  runner (`JobRunnerContext.during`); `process`, `drain` and the Workers consumer run the attempt as before.
  
  `@stackra/runway`: a Worker member's `vars` or `secrets` may not name `STACKRA_WORKER_PLATFORM`
  (`WORKER_RESERVED_VARIABLES`), which would let a deployed Worker read as a developer machine.
  
  `@stackra/infra-cloudflare`: every Hyperdrive configuration `workerServiceResources` declares has query caching
  disabled, so a cached read can never answer another tenant's rows.
- 35891b9: The Workers target's service config defaults are one preset in Runway, and gen honours the `cloudflare` hosting
  preset (ADR 0542, STA-3397).
  
  `@stackra/runway`: `WORKERS_SERVICE_CONFIG` holds the drivers a service takes on Cloudflare Workers, by config key:
  queues and the broker on `cloudflare_queues`, the database through `hyperdrive`, locks and the shared cache on
  `durable_object`, and the edge guard's nonce store on `cache`, so a replayed nonce is refused in every isolate.
  
  `@stackra/cli`: `stackra create --target workers` writes that preset into each deployed environment's
  `defaults.service.config` instead of a list of its own, so the edge nonce store and the Durable Object cache are set
  too. Each stays a value in `runway.yaml`.
  
  `@stackra/gen`: under `hosting: cloudflare`, a deployed environment (preview, staging, production) that writes no
  `destinations` block is a Workers environment, as Runway resolves it. Before this gen saw only environments that named
  `cloudflare-workers` themselves, so an app made with `--target workers` got Workers files only for those.
- Updated dependencies [76c533c]
- Updated dependencies [16e6993]
- Updated dependencies [030d798]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [c2c1b23]
- Updated dependencies [31613c2]
- Updated dependencies [06dfe27]
- Updated dependencies [1f9406f]
- Updated dependencies [470da06]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/app@0.35.0
  - @stackra/console@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- c344c82: `stackra dev --surface console` serves a Stackra line's console end to end (A50, ADR 0515 decisions 4 and 5): after
  gen it builds that surface from the installed `@stackra/stackra-console` and gen's bundle (`buildProduct` with the new
  `surfaces` and `stackraVersion`), serves it on `127.0.0.1:3710` (`previewServe` with the new `intercept`) with
  `POST /__stackra/dev/sign-in` in front, and prints the console line. The one-time code is issued only in `dev` and
  never under `--tunnel` (nor exchanged there), judged by the socket's address (never a forwarded-for header) and a
  loopback `Host`, printed only to a terminal and never logged; the token is the seeded dev user's. `stackra build
  --product` builds an app on Stackra's lines alone under `@stackra`, pins a Stackra line the app has not installed to
  this release, and `STACKRA_LINE_OWNER` moves to `@stackra/runway`. gen removes the surface bundle files of a service,
  resource or surface that is gone, and a refused bundle's.
- 1283d52: Runway reads a Stackra line's surface (A50, ADR 0441 and 0481 as amended on 2026-12-04): `surfaces.<s>.delivery`
  (`edge`, the default, or `static`) in the root runway schema and its JSON copies, any other value refused.
  `checkoutLine` checks a `stackra/*` line out of `@stackra` whatever scope the product's lines use, and takes an exact
  `version` to fetch instead of the highest release of the major, refusing one off the line or not released.
- b30777a: A call no longer stalls when every pool connection is taken by calls that each need a second one (STA-1716). A call
  holds its isolation transaction (ADR 0495) while a `requiresNew` store opens another connection, so with as many
  concurrent calls as the pool had connections every call waited for a second that never came, and the `pg` pool waits
  without a limit. `PostgresDatabaseDriver` now admits every transaction that takes a connection of its own through a
  connection gate by its depth: `max - (nesting - 1)` units run at the top level and one place per deeper level stays free,
  so a chain no deeper than `pool.nesting` (default 4) always finishes. A chain deeper than the pool is refused at once
  with a `RangeError`, and a transaction that waits past `pool.acquireTimeout` (default 30 seconds) is refused with the
  new retryable `ConnectionPoolExhaustedError` (`connection_pool_exhausted`, 503). `DatabaseConfig.pool` takes the two
  new optional fields. `poolMaxOf` in `@stackra/runway` now refuses a `poolBudget` that gives an instance fewer than two
  connections. See the ADR 0473 note of 2026-11-26.
- 760afd7: Every created app now answers the runtime's health probes. `stackra gen` writes `GET /healthz` and `GET /readyz` as
  raw, public endpoints (`probeHealthz`, `probeReadyz`), answered by the server app's own probe (`app.probe`) with
  `Cache-Control: no-store`, outside the request guards. Before this, a created app answered 404 on both, so runway's
  verify, which polls `<origin>/readyz` after a deploy when the environment names an origin, could not pass.
  
  A path is unique within one runtime app, so the routes have one owner per app: every standalone service serves its
  own; in a host app (several members in one existing app) the first member by path does. The root `runway.yaml` can
  hand a host app's routes to another member with the new optional `probes.service` (a snake-case member key;
  `@stackra/runway`'s root schema and `tools/schemas/runway-root.schema.json`). Gen refuses a key that is no host-app
  member (`probe_service_unknown`) or that two host apps share (`probe_service_ambiguous`), and a route already on
  `/healthz` or `/readyz` in the owner's app, its own or a host app's hand-written one (`probe_path_taken`).
  
  `@stackra/app`: `/readyz` now answers a bare `{"status":"ready"}` (200) or `{"status":"not_ready"}` (503) and no
  longer names each dependency in the public body; the down checks' names are reported to the `ErrorReporter` as the
  new `NotReadyError`, once each time the set of down checks changes. The checks run single-flight and a round is reused for `READINESS_CACHE_MS` (2 seconds), so a
  caller looping the public route cannot multiply load on the dependencies. `ProbeAnswer.body` is typed to those status
  words.
  
  `@stackra/cli`: `stackra validate`'s `any` count no longer reads `.cache` folders or symbolic links, so a dangling
  link a test leaves under a gitignored cache cannot crash it.
  
  Also: the gen test of a member inside an existing app writes its workspaces inside its own per-run folder and removes
  them, so a `stackra validate` after the tests no longer trips on the dangling link one case leaves, and two runs on one
  checkout never delete each other's workspaces.
- f79b3f6: Gen now sorts every compiled migration statement into one of the four ADR 0159 classes: `additive`, `online`,
  `contract` or `banned` (STA-2866). A migration takes the highest class among its statements, and `contract` and
  `banned` count as destructive. Each top-level statement of a raw `schema.sql()` string is classed alone. Every
  service gets `.stackra/migration-safety.json` (`stackra.migration-safety/v1`) next to its compiled SQL, with no rows
  when it has no migration. Gen refuses a banned statement as `migration_banned`. A banned statement is a data write, an
  index built on an existing table without `CONCURRENTLY`, a lock or a table rewrite. A table made with
  `CREATE TABLE IF NOT EXISTS` counts as existing, since it may be adopted. Gen never guesses safe: a statement it cannot
  read is `contract`, a read or a `DO` block that calls a function outside a short read-only list (aggregates, settings,
  advisory locks) is `contract`, `SELECT … INTO` and a filled `CREATE TABLE … AS` are `banned`, and comments, literals and quoted names never change the
  class. A call's name is read whole in any script, so `ücount(` never passes as `count(`. An `ADD COLUMN` that makes
  Postgres rewrite the table is `contract`: a volatile default such as `gen_random_uuid()` or `nextval()`, a `serial`
  type, a stored generated column or an identity column; a constant or stable default such as `now()` stays `additive`.
  Security that narrows what the running release reads or writes is `contract` on an existing table: `ENABLE` or
  `FORCE ROW LEVEL SECURITY`, a restrictive policy, any `ALTER POLICY` and any `REVOKE`.
  Ten released migrations already hold a banned statement. They are frozen, so gen keeps compiling them and classes them
  `banned`; so is any migration the service's committed migration lock names, since a database may already have applied
  it. New exports: `classifyMigrationStatement`, `classifyMigrations`, `emitMigrationSafety`,
  `MIGRATION_SAFETY_FILE` and the `MigrationSafety*` types.
  
  `runway evidence` now fills `destructive` and `destructiveMigrations` instead of always writing `null`:
  
  - A service target reads the classes of each service it ships.
  - A client target (`eas`, `mintlify`, `npm`, `electron-release`) is `false`.
  - A Workers member is `false` when its config has no Durable Object migrations and no D1 binding.
  
  A service whose safety file is missing (gen has not run, as on a fresh checkout) is `null`, never `false`.
  
  The new `runway migrations:record` command runs after a deploy step succeeded and writes
  `runway-migrations-<environment>.json`, the migrations that deploy applied. The next deploy to the same environment
  passes that record to `runway evidence` with the new `--previous <file>` option, so only a destructive migration that
  is new to the environment counts. Without it, a service that holds a destructive migration leaves `destructive` at
  `null`, so the owner approves the deploy.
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
- ee066a8: Public packages carry nothing internal (STA-2876). Examples, fixtures, comments, READMEs and changelogs use neutral
  names (acme, bistro, `dev.example`, `/Users/me`) instead of internal product, person, host, account and vault names.
  
  `@stackra/runway`: a pull request's preview host lives in the product's own zone. Set
  `environments.preview.domains.pullRequestZone` in the root runway (for example `preview.example`); a pull-request
  `publishProduct` without it is refused before any upload or write. `pullRequestPreviewHost(product, n, zone)` takes the
  zone and refuses one that is not a lowercase host name of two labels or more, and `PULL_REQUEST_PREVIEW_SETTINGS` no
  longer has `zone`.
  
  `@stackra/infra-testbed`: the boxes' EC2 key pair is a stack setting, `AwsTestbedOptions.keyPair` (Pulumi config
  `keyPair`). `TESTBED_DEFAULTS` now defaults `keyPair` to `stackra-testbed`, `keyFile` to `~/.ssh/stackra-testbed.pem`
  and `awsProfile` to `figentra`; a stack that uses another pair names it.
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
- 3d99f09: An environment's `region` now takes any provider region (STA-2896). `environments.<env>.region` names an AWS region id
  (`us-east-1`, `ap-south-1`), a Google Cloud one (`europe-west1`), or a key of the root `regions`; `me`, `eu` and `ksa`
  stay as named presets. The new `resolveRegion(root, name)` answers the cloud and location a name stands for, and
  `REGION_PRESETS` holds the three presets. `checkEnvironmentRegion` no longer says figentra/infra places the environment:
  it names the three forms, refuses a region that resolves to nothing, asks any Google Cloud environment for a project
  (`providers.gcp.projects`, or `providers.gcp.project: true`), and applies the t4g and m6g cache refusal to
  me-central-1 by location. `unusedCloudOptIns` counts every AWS environment. The JSON schema's `region` is a lower-case
  string instead of an enum. See the ADR 0524 amendment of 2026-11-27.
- b052b6b: `devComposeOf(input)` plans the dev compose of a lane from the root runway's `environments.dev.infra`: every block
  that is not Encore's own (`gateway`, `postgres`) becomes a Compose service of its kind (`DEV_INFRA_KINDS`: `valkey`,
  `seaweedfs`, `mailpit`, `clamav`, `otel-lgtm`) or of its own `containerPorts`, published on 127.0.0.1 at the runway's
  ports moved by lane, with health checks, named volumes, SeaweedFS buckets made at start and `when: opt-in` profiles.
  It returns the variables a member needs to reach them (`*_VALKEY_URL`, `AWS_ENDPOINT_URL_S3`, `SMTP_HOST`/`SMTP_PORT`,
  `OTEL_EXPORTER_OTLP_ENDPOINT`), with SeaweedFS's placeholder AWS key pair apart as `fallbackCredentials` (never a
  global variable over a developer's own credential), and refuses a missing image or port, an unknown kind, a bad bucket or two blocks giving
  one variable. `writeDevFacts` now writes the gateway's and each container's address into `.stackra/dev/ports.json`,
  so a `from-port: valkey` var resolves (STA-2664). SeaweedFS runs
  with its telemetry off (`-master.telemetry=false`).
- eabcd6e: `plannedExtensions(services, environment, members?)` and `createExtensionsScript(extensions)` give the infrastructure
  the Postgres extensions a server must hold and the idempotent psql script that creates them with the admin login in
  `template1` and every database that takes connections, before any migration runs (ADR 0160 note of 2026-11-26). The
  script refuses a name outside `PostgresExtension` and stops non-zero at the first database psql fails in.
- b51486a: BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading. A root
  `runway.yaml` that still holds it, empty or filled, is refused with one issue, code `runway_engine_block_removed`
  (exported as `ENGINE_BLOCK_REMOVED` so the CLI's checks report the same code). The published root schema no longer
  lists the block. Stackra runs the engine itself and needs no app key.
  
  Runway's root defaults are one table, `RUNWAY_DEFAULTS` (plan A42): every key carries a level (`RunwayKeyLevel`:
  must or recommended) and, where Runway has one, a default value. The loaders apply it under the file: a root that
  names no environment gets dev, preview, staging and production; a root that names some gets exactly those. The
  one-line `hosting:` preset (`HostingPreset`, `compose` when absent) gives each deployed environment without a
  `destinations` block its services destination. Self-hosting is the default and the only preset. A root that writes every default out resolves exactly
  like one that writes `environments: {}`, and a full-form file keeps every value it sets.
  
  - `stackra runway show [--resolved] [--member <name>] [--diff] [--json]` prints a runway file with each value's
    source (built-in, preset, root or member). `--diff` lists the keys written with the default value and the
    must-have and recommended keys still without one. Read-only, no network, secret names only.
  - The published `schema/root.json` carries `hosting` and the defaults table as `default`s, and every description
    starts with "Must have:", "Recommended:" or "Optional:"; a test holds the table and the schema together.
  - `runway validate` warns, instead of refusing, about the planned `compose` destination, and asks no region of a
    self-hosted environment. A deploy to `compose` is still refused until its driver ships.
  - New exports: `RUNWAY_DEFAULTS`, `RunwayKeyLevel`, `compareWithDefaults`, `HostingPreset`, `RunwayValueSource`,
    `resolveRootRunway`, `resolveMemberRunway`, `renderResolvedRunway`, `PLANNED_DESTINATIONS`,
    `plannedDestinations`, `ENGINE_BLOCK_REMOVED` and the types `DefaultsDiff`, `RunwayDefault`, `ResolvedEntry`,
    `ResolvedRunway`.
- c4a19e8: **Breaking: a Worker deploy now proves which version answered its smoke.** `@stackra/runway` is still 0.x (and every `@stackra/*` package shares one fixed version), so this ships as a minor bump, but it **breaks a Worker deploy that has not adopted it**. Do both steps below before upgrading, or every Worker deploy fails:
  
  1. **Give every Worker member at least one smoke check** (`targets.cloudflare-workers.members.<key>.smoke`). A member with none is now refused before anything ships.
  2. **Make every Worker name its version.** Give it a `version_metadata` binding (`CF_VERSION_METADATA`) and send its id in `x-stackra-version` on every answer. For an assets-only Worker, add a script that answers only `GET /-/version` with `{ "version": "<id>" }` and the same header (`run_worker_first: ["/-/version"]`), and set `versionProof: route` on the member. A Worker whose answers name no version fails every deploy step.
  
  ### Breaking
  
  - A Worker member with no smoke check is refused before anything ships.
  - A smoke answer with no version proof fails the step: no `x-stackra-version` header naming the version under test, or, with `versionProof: route`, no `/-/version` route answering it.
  
  **What changed.** The `cloudflare-workers` provider's smoke now proves which Worker version answered, so a deploy can no longer pass its smoke on the old version. Before, it smoked a new version through `Cloudflare-Workers-Version-Overrides` while that version was in no deployment. Cloudflare honours an override only for a version in the current deployment and routes any other request as usual, so the "0% smoke" checked the version already serving and passed even when the new one was broken.
  
  - **0% stage first.** The provider adds the new version to the deployment at 0% (`wrangler versions deploy <serving>@100 <new>@0`), smokes it there by override, and only then moves traffic in the member's `rollout` steps (10/50/100 for an `api` member in production), smoking after every step, the 100% one included. A failed 0% smoke takes the version out again and moves no traffic; a failed later step puts the previous version back.
  - **Every answer names the version.** Each smoke answer must name the version under test, in its `x-stackra-version` header or, with `versionProof: route`, in the `/-/version` route read before and after the checks. Another version answering fails the step. A route member's `/-/version` answering 404 counts as another version.
  - **`current` names the commit that serves.** A partial step deploys with the message `<sha> (<percent>%)` and the rollback after a failed step with `<sha> (rolled back to <version>)`. Only the 100% step carries the bare SHA, and `current` skips a failed attempt's deployments.
  - **Promotion inside the job.** After the 0% smoke, each step's smoke has `stepSmokeAttempts` (6) attempts per check. With `RUNWAY_DEPLOY_DEADLINE` set (epoch seconds; the reusable Workers workflow sets it 3 minutes inside its 30-minute timeout), no traffic moves unless the holds fit, and a step's smoke stops before the deadline, so the previous version goes back rather than the job being killed mid-split. A failed rollback is reported together with the smoke failure that caused it, saying the traffic may still be split.
  - **Rolling back to an older version.** `verify` proves the version its record names. A version uploaded before this change names none: its answers must still be 2xx, and Cloudflare's own deployment must show it at 100%. Core `rollback()` now rolls back every target before it throws, then names each target that is down in one `RunwayDeployFailedError`.
  - **A never-deployed Worker** is recognised only by Cloudflare's code 10007; any other `wrangler deployments status` failure (a wrong account, a renamed Worker) stops the deploy.
  
  `WORKER_VERSION`, `WorkerVersionProof` and `servedVersionProblem` are exported, so another smoke (the box deploy's) can apply the same proof.

### Patch Changes

- 8ca387c: `checkActionStores` also requires the driver a deployed environment selects for `config.actions.stores.<field>` to be a
  candidate of the port in the member's generated manifest (`postgres` comes with `@stackra/database`, `valkey` with
  `@stackra/actions`), so `runway validate` and `stackra validate --repository` no longer approve a driver the service
  cannot build. A manifest row without `candidates` is still held to durability only.
- 5ef9f71: The commands a newcomer runs first (`stackra new`, `gen`, `dev`, `test`, `check`, `verify`, `console`, `db seed`,
  `db diff` and the rest that still parsed their own line) are now `@stackra/console` command classes, so no command is
  left on the console's passthrough (STA-2883, ADR 0500 decision 7).
  
  - `stackra <command> --help` lists every argument and option with a description and examples; an unknown option or a
    bad choice (`gen --backend tsc`) exits 2 before anything runs.
  - `stackra new` in a terminal asks what the line left out: the kind, the name, a service's API area, a package's
    category, and a template kind's description and summary. Without a terminal it asks nothing and exits 2 naming the
    flag; a template kind without `--description` or `--summary` now exits 2 (it exited 1).
  - `--json` works on every command. `stackra gen --json` reports each member's outcome and every refusal and warning
    with its code, file, line, column, subject, message and fix (the service runtime's files as a count);
    `stackra check --json` (and `validate`, `verify`, `code:check`, `code:fix`) reports `{ phases, findings }`; a
    command with no data of its own reports its exit code and output lines, and its text moves to standard error.
  - Text output is unchanged. `legacyCommand` is gone: a command's name and description live on its class, and the
    front door (`stackra`, `--help`, `help`) still places it under the same heading.
  - The tool commands (`dev`, `build`, `start`, `typecheck`, `test`, `lint`) still hand the words after `--` to the
    task's tool at the workspace root, and `stackra dev --verbose` (now the console's own `--verbose`) still shows the
    tool's raw output. The check commands keep `--list` and `--allow-skip`; `--list --json` writes the steps as the
    document's data.
  
  `stackra dev` takes the dev compose's opt-in blocks as `--opt-in <name>[,<name>]` beside `--no-infra` (never released
  as `--infra`, which beside `--no-infra` would be its negation); Runway's dev compose message and schema text name
  `--opt-in`.
  `check`, `validate`, `verify`, `code:check` and `code:fix` take their shared flags from one option set (`@Options`),
  with the same names and help.
- 88a9d1a: Dev sign-in (STA-2795): a service run by `stackra dev` now accepts dev tokens, so a new app's protected routes can be
  called locally with no identity provider. `stackra dev token` prints one for the workspace's seeded dev user (or
  `--user`, `--realm`, `--scope` with `--scope-id`, `--role`, `--permission`, `--ttl`); the first `stackra dev` of a
  service makes the ES256 key pair and the user in `.stackra/dev-issuer.json` (git-ignored, mode 600) and hands the
  service only the public key in `STACKRA_DEV_ISSUER_KEYS` with `STACKRA_ENVIRONMENT=dev`.
  
  `@stackra/app`: `BearerConfig` reads `devKeys` (`STACKRA_DEV_ISSUER_KEYS`) and no environment: whether dev tokens
  pass is the answer of the one environment reader (`readEnvironment`, STA-2844), never a configuration value, so a
  values layer or a host override cannot turn dev sign-in on. `CallAuthenticator` and `BearerTokenGuard` verify through
  the new `verifyCallToken(token, config, keys, environment)`, which accepts a token from `DEV_ISSUER` under the dev keys
  with every check a real token gets, and pass it the reader's answer on every call. `devIssuerKeys(config,
  environment)` refuses dev keys in any running environment but `dev` with `ConfigInvalidError`, and `createApp` calls it
  with the environment it boots as, before the generated boot, so a deployed service that carries the key never
  starts. New exports: `DEV_ISSUER`, `createDevIssuerKey`, `mintDevToken`
  (`@stackra/app`) and `devIssuerKeys`, `verifyCallToken` (`@stackra/app/server`). ADR 0206, amendment of 2026-11-26.
  
  `@stackra/config`: `SAFETY_CRITICAL_VARIABLES` gains `STACKRA_DEV_ISSUER_KEYS`, so the dev key set is runtime-only
  like the running environment: `buildConfig` refuses `app.bearer.devKeys` from a values layer and `runway validate`
  refuses it in a runway `config` block. `@stackra/runway`: that refusal's message fits every safety-critical variable.
  
  `@stackra/infra-testbed`: the box sync leaves out `.stackra/dev-issuer.json`, as it does the dev secrets.
- bb80513: Monitoring for paths a plain status check cannot see, and heartbeats for CI itself (STA-2955).
  
  - An `observability.uptime` entry can check a `keyword` the body must hold, or name a `package`: the monitor then runs a Playwright scenario that installs the package's `latest` from the registry at its URL (dist-tag, manifest, tarball) and fails naming the first step that does not answer. One check per entry; two are refused.
  - `observability.heartbeats.workflows` lists scheduled CI workflows that beat a Better Stack heartbeat after they pass. `secret` names the CI secret (listed in `secrets.ci`) that holds the ping URL, never the URL. The stack declares one heartbeat per entry and exports its ping URL as the secret output `workflowHeartbeats.<secret>`; `workflowHeartbeats` is exported from `./node`.
  - `@stackra/runway` accepts the new keys in the root runway.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- 69526c3: `holdsEngineBlock(document)` is exported from the package entry, so `@stackra/cli` finds the removed engine block with
  Runway's own detector and reports it with Runway's own `ENGINE_BLOCK_REMOVED` text.
- 19a4f6c: A Worker deploy prints its progress while it runs, with every secret masked. `CloudflareWorkersProviderDriver` writes
  one line per phase to its new `log` (standard error by default): the build, each D1 migration, the upload, the version
  id, the 0% stage, each smoke attempt with its answer, each rollout step with its percentage, each hold with its length
  and end time, the rollback after a failed step and its result, and the lines of `verify` and `rollback`. Each
  command's own output (wrangler's, turbo's) streams to the same log line by line, and every line, as well as a failed
  command's message, has the member's secrets, its smoke bearers and the Cloudflare API tokens masked as `***`.
  Before, `runProgram` buffered a command's output until it exited and the driver printed nothing, so a deploy was
  silent for many minutes through the upload, the 0% smoke (up to ten minutes) and each five-minute rollout hold.
  
  `runProgram` now runs a program with `spawn` and takes an optional `onLine` (on `CommandRunner`'s options): each
  line the program prints, on standard output and standard error, is handed over as it is printed, and the standard
  output is still answered whole. Without `onLine` nothing is streamed; a caller that prints the line masks it first.
- 1893cce: The shared `secrets-decrypt` action no longer needs the Stackra registry: it runs runway's own `decryptScope` and
  `exportToGithubEnv` from the source at the action's ref (`decrypt-from-source.mjs`, Node's built-in type stripping, no
  install), so CI and deploys decrypt their secrets while the registry is down. The published `@stackra/runway` is the
  fallback when that source cannot load, and the path a caller takes with an explicit `runway-version` or
  `runway-source: registry`. The decrypt functions' file contracts now say they stay loadable without an install
  (builtins and runway's own files only); a test runs the action's step with the registry blocked (STA-2954).
- Updated dependencies [422f765]
- Updated dependencies [bea5ceb]
- Updated dependencies [b83a925]
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [5ef9f71]
- Updated dependencies [6c6f275]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [a0f3ad6]
- Updated dependencies [ebc2e42]
- Updated dependencies [5c17430]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [512397e]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [83f6a35]
- Updated dependencies [760afd7]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [6add9b1]
- Updated dependencies [d24706c]
- Updated dependencies [fd33bf4]
- Updated dependencies [13ce6ae]
- Updated dependencies [601c9a3]
  - @stackra/app@0.34.0
  - @stackra/config@0.34.0
  - @stackra/console@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- e885a38: A service's generated Encore services move out of the `.stackra` dot folder, so Encore finds them: it skips dot
  folders when it discovers services, and an Encore build of `.stackra/encore/<svc>/` had no services at all.
  
  - `stackra gen` writes them into `stackra-encore/<svc>/` at the member root, beside `encore.app`; `@stackra/gen`
    exports the folder name as `ENCORE_SERVICES_DIR`. The runtime entry and gen output stay in `.stackra/`, and the
    generated files import them from there.
  - `stackra dev` runs `encore run` in the member root.
  - Runway's Encore Cloud deploy tree carries `stackra-encore/` and reads `encore.app` from the member root.
  
  Add `stackra-encore/` to your repository's `.gitignore`, then regenerate (`stackra gen`). The old
  `.stackra/encore/` can be deleted; Encore never discovers it.
- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/app@0.33.1
  - @stackra/console@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Minor Changes

- 0f7448f: A root runway can declare one `gotenberg` resource, the PDF engine `@stackra/documents` renders through. Runway runs it
  as an internal Fargate workload:
  
  - the Chromium image pinned by digest and pulled through the ECR pull-through registry named in
    `shared.network.registry`;
  - basic auth on, no URL fetching;
  - its own 443-only egress group;
  - FARGATE_SPOT outside production.
  
  `ensureGotenbergCredentials` writes the password once and hands every consumer `DOCUMENTS_GOTENBERG_URL` and
  `DOCUMENTS_GOTENBERG_AUTHORIZATION`.
- c7144a0: The white-label job starter (ADR 0439 decision 8, STA-2074). `startWhiteLabelJob(request)` turns the OS event
  `white_label.build.requested.v1` into the mobile job's variant and runs `runMobileJob` for the event's app.
  `whiteLabelVariantOf(event)` carries the scope, the entitlement keys and the identity parts the scope sets; a null,
  empty or blank part is dropped, so the runway entry's stays. An event with no scope or app is refused before the job
  runs. `WhiteLabelBuildRequested` and `WhiteLabelJobRequest` are exported.

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/app@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/console@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [33f61e5]
- Updated dependencies [9ddce28]
  - @stackra/app@0.32.0
  - @stackra/config@0.32.0
  - @stackra/console@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Minor Changes

- 5585893: `providers.github` takes the repository metadata: `description` (one sentence, at most 350 characters), `topics`
  (lower-case GitHub topics, each once, at most 20) and `homepage` (an absolute URL). `githubPlan` carries them and
  `githubStack` sets them on the repository (`description`, `topics`, `homepageUrl`), so a `preview` of the github
  stack shows a repository whose metadata drifted from its runway. `@stackra/runway`'s closed `providers.github`
  schema takes the same three keys, so `parseRunway` accepts them.
- ebfd942: `runMobileJob` reads mobile `whiteLabel.entitlement`: a scope-started white-label build is refused unless the
  variant's new `entitlements` list holds it. The field leaves `RUNWAY_UNREAD_FIELDS` and its schema description no longer
  says "Not read yet".
- 670f75c: A workload can name `migrate: { command, timeoutMinutes? }`: a one-off task with the workload's image, env, secrets
  and resources that runs once per new revision before the service rolls, and stops the apply when it fails or times
  out (15 minutes by default). On AWS it is a second Fargate task definition run by a Pulumi dynamic resource through
  `@aws-sdk/client-ecs`, which the stacks repository must list beside `@pulumi/aws`.

### Patch Changes

- @stackra/app@0.31.0
  - @stackra/console@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- a3a3190: A service runway's `environments.<env>.database.extensions` now takes only the Postgres extensions ADR 0160 approves:
  vector, pg_trgm, ltree, citext, pgcrypto, postgis, pg_stat_statements and btree_gist. `@stackra/runway` exports them
  as the `PostgresExtension` enum and the frozen `APPROVED_POSTGRES_EXTENSIONS` list, and the shipped
  `schema/service.json` carries them as an `enum` on `extensions.items`. Any other name is refused with its path.
  
  The AWS runtime plan carries each Postgres server's extensions (`DatabasePlan.extensions`, the names its member
  consumers list, once and sorted) and those it preloads (`preloadLibraries`). A server that preloads one gets its own
  parameter group (a cluster parameter group on Aurora) setting `shared_preload_libraries`, applied at the next reboot.
  
  `@stackra/database`'s `Extension` adds `BtreeGist`, so a migration may run `schema.createExtension(Extension.BtreeGist)`.
- 0765ecc: Runway publishes a pull request's preview (STA-1907, ADR 0289 decision 7).
  
  - `publishProduct({ environment: "preview", pullRequest: n })` uploads the console bundle and writes
    `host:<product>-pr-<n>.dev.example` and `release:<product>:console:pr-<n>`, both expiring after 7 days, with no canary; the
    answer carries `host`. A host row another product holds is refused before any upload. `pullRequestPreviewHost(product, n)` and `PULL_REQUEST_PREVIEW_SETTINGS` are exported.
  - `EdgeKvWriter.put(key, value, ttlSeconds?)` takes an optional expiry; `WranglerEdgeKvDriver` passes it as `--ttl`.
  - `EdgeKvWriter.read(key)` answers the row or `null`; every driver implements it (wrangler's `kv key get --text`,
    where the API's 404 is `null`).
  - The product command takes `--pr <n>` (or `STACKRA_PULL_REQUEST`) with `--env preview` (digits only), and prints the host.
- f4df473: A worker workload needs no port: `port` and `health` are optional unless the workload is `public`, and an internal
  worker may name `healthCommand`, which becomes its Fargate container's health check (no port mapping is declared).

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [04d04e4]
- Updated dependencies [0394e56]
- Updated dependencies [7d60f82]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [0765ecc]
- Updated dependencies [cd2496b]
  - @stackra/contracts@0.30.0
  - @stackra/app@0.30.0
  - @stackra/container@0.30.0
  - @stackra/console@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
  - @stackra/app@0.29.0
  - @stackra/container@0.29.0
  - @stackra/console@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/app@0.28.0
  - @stackra/console@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/app@0.27.0
  - @stackra/console@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/app@0.26.0
  - @stackra/console@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/app@0.25.0
  - @stackra/console@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/app@0.24.0
  - @stackra/console@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [c26fb86]
- Updated dependencies [6edeee4]
- Updated dependencies [a42a80c]
  - @stackra/app@0.23.0
  - @stackra/console@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [940e198]
  - @stackra/app@0.22.0
  - @stackra/console@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Minor Changes

- 2974e54: Subresource Integrity for extension bundles. The bundle build records a sha384 for every emitted file in
  `bundle.manifest.json` (`integrity`). Runway refuses to publish a bundle whose file is missing or changed since the
  build, carries each value by URL on the edge release, and the shell page pins every bundle URL with it: an
  `integrity` attribute on each modulepreload and stylesheet link, and the import map's `integrity` block for the
  chunks no link names. A bundle built before this has no `integrity` and renders as before.

### Patch Changes

- Updated dependencies [ae9cb23]
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/app@0.21.0
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/console@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Minor Changes

- 3b48b0f: `runway evidence` judges `rollout` per target. A production Workers member with more than one traffic step and no
  Durable Object migration is `true`; a migrating or single-step member, and every other declared target, is `false`; an
  unknown is `null`. `rolloutDetail` adds `steps` and `floorReason`; `release.strategy` is no longer read.
  
  Every Worker now moves production traffic in `[10, 50, 100]` steps by default. The `public-site`, `internal-tool` and
  `cache` presets stay at one step, and a member can name its own. A Worker that was never deployed moves at once, since
  there is no version to split with.

### Patch Changes

- 671c9fd: The `encore-cloud` driver's verify polls `<origin>/readyz` with backoff (5 s, doubling to 60 s) while Encore Cloud
  builds the pushed commit, instead of reading it once right after the push. A 404 ("application not found"), a 5xx or
  no answer counts as still building until `encore.readyTimeoutMinutes` (15 by default) passes; then verify reports down
  with the last answer. A first deploy no longer fails verify before Encore has built it.
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/app@0.20.0
  - @stackra/console@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- bac874e: The last Infisical uses in the developer packages move to sops and figentra/secrets (ADR 0525).
  
  - `stackra mcp exec -- <argv>` decrypts each `$NAME` the command names with `sops exec-env` from the `agents` scope of
    the local figentra/secrets clone (`$STACKRA_SECRETS_DIR`, default `~/.stackra/secrets`), one nested call per secret,
    instead of `infisical run`. Its `--env` and `--path` flags are gone; `McpExecOptions` is now `{ secretsDir? }`.
  - Mobile onboarding no longer writes the FCM key to a vault: it goes only to EAS, its one reader, and running the
    `push` step again replaces a lost key. `InfisicalVaultWriterDriver` is removed, and `MobileOnboardRequest` has no
    `vault` port. A missing root-kit name prints `pnpm secrets:put <NAME> --scope ci/production/store` as its owner step.
  - gen's `env` manifest rows no longer carry `home` (the Infisical folder `/runtime/<member>`), and the field is gone
    from the `StackraManifest` type; runway already ignored it. Products regenerate their manifests after the release.
  - `stackra dev --tunnel` names the sops way to start with `CLOUDFLARE_TUNNEL_TOKEN`, and the service template's
    `runway.yaml` header names figentra/secrets.
- 414586e: `runway evidence <environment> --target <t> --sha <sha> [--member <m>]` writes the approvals bot's evidence for
  one deploy job (ADR 0533): `runway-evidence-<environment>[-<member>].json` with the repo, commit, target and member,
  `rollout` (true only for a gradual `release.strategy.kind` with `autoRollback`) and `destructive` (null, the owner's,
  until gen classifies migrations). The contract `runway.evidence/v1` is agreed with figentra/infra's classifier.
- 7a83de3: `runway validate` warns on every Mintlify field a root runway still sets (ADR 0514): `providers.mintlify`,
  `targets.mintlify` and a `mintlify` destination. The docs app is a Fumadocs site on a Worker, deployed by
  `cloudflare-workers`. The fields stay accepted for one release; the `mintlify` driver goes with them.
- 1f33c82: Runway no longer reads Infisical (ADR 0525). The secret sync (`runway secrets sync`, and `stackra deploy` with
  `secrets.sync: on-deploy`) and the Workers provider read every declared secret from the job's environment, where
  `.github/actions/secrets-decrypt` put the product's sops scope. `--from-env` is still accepted on both commands but does
  nothing and prints a deprecation note; it goes in the next minor release.
  
  - A product's runtime secrets live in the scope `products/<project>/<dev|staging|production>`; a preview reads dev's.
    `deployPlan` gives `secretScope` in place of `infisicalEnvironment`, and a `SecretSyncEntry` gives `scope` in place
    of `path`. The secret entries of `deployPlan(...).sync` no longer carry a `path`.
  - `providers.infisical` is no longer typed in the root schema, and `secrets.defaultPath` is ignored. A runway.yaml that
    still has either passes validation, and `runway validate` warns on each for one release: remove them.
  - `runway env check` checks each name against the sops scope of its environment, and counts the `names:` of a
    `secrets-decrypt` step as declared, in place of Infisical `secret-name:` steps. Names only, no login.
  - `runway env check --values --env <env>` reads the values from the job's environment and checks only that
    environment; `--project-id` is gone.
  - `runway env orphans <env> [--dir <d>]` lists the scope's names from its ciphertext file names, decrypting nothing;
    `--project-id` is gone.
  - `readMemberSecrets` takes `env` and no longer takes `source` or `run`. `syncSecrets` no longer takes `fromEnv`.
  - infra-github still sets the `INFISICAL_DOMAIN` and `INFISICAL_PROJECT_ID` variables from an untyped
    `providers.infisical` block while CI logins need them.

### Patch Changes

- 2933e48: `publishProduct` requires canary scopes only in production. D6 stages a release for real tenants first, so a dev or
  staging publish without `canaryScopes` now writes the `release:` pointer directly instead of refusing. Production
  still refuses without them unless the release is marked first.
- e105174: The infrastructure and developer packages describe sops and figentra/secrets instead of Infisical (ADR 0525).
  
  - `@stackra/infra-aws-runtime`: the RDS Proxy login secret's description names the vault, not Infisical, so the next
    apply updates that description in place. The docs name the vault and runway's secrets sync.
  - `@stackra/infra-tools`: the tools-stack secrets sync is the vault's (`secretsSync` keeps its shape: `source`,
    `principal`, `externalId`); the missing external id error names the secrets sync.
  - `@stackra/infra-github`, `@stackra/infra-cloudflare`, `@stackra/infra-identity`, `@stackra/infra-observability`,
    `@stackra/runway`, `@stackra/mcp`, `@stackra/cli`, `@stackra/fiscal`, `@stackra/licensing`: docs and comments only.
    `githubPlan` still turns `providers.infisical` into the `INFISICAL_*` CI variables until plan phase P6.
- c239773: `DeployRunways` types the root runway's `providers.encore.app`, the Encore app the secrets sync writes into, so the
  sync and its callers typecheck again.
- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/app@0.19.0
  - @stackra/console@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- baee3a3: The Cloudflare Workers provider hands secrets to `wrangler versions upload` in a 0600 file in a fresh temporary
  folder, removed right after the upload, instead of `--secrets-file /dev/stdin`, which wrangler can't open when stdin
  is a socket (Linux CI runners, ENXIO).
- @stackra/app@0.18.1
  - @stackra/console@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- 15cd10c: The Encore deploy commit holds every service member as one Encore app at the repository root (STA-2194): it rewrites
  each member's `#` imports to relative paths through the member's own package.json map (Encore resolves neither
  `imports` nor a per-member tsconfig), drops the members' `__tests__` folders and writes `encore.app` at the root. A
  product with several services (billing, pay, commerce, os) now deploys as one app, and the members' apps must name one
  Encore app id.
  Each service declares `encore.dev`, which Encore Cloud installs from the service's package.json.
- dbf1c33: The secret sync writes Encore secrets from a temporary folder holding only `encore.app` with the root runway's
  `providers.encore.app`, instead of `<repo>/.stackra/encore`, which gen never writes (the generated app sits under each
  service member, and the deploy commit roots it at the repository). tamo's staging sync failed with ".stackra/encore
  does not exist". A runway without an Encore app id is refused before anything is written (STA-2193).
- @stackra/app@0.18.0
  - @stackra/console@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- 2da4d9d: Fixes from typechecking os on 0.17.1. Runway's eleven commands and `stackra runway` are `bin` commands, so no member
  hosts them (their classes are not exported from `@stackra/runway/node`), and gen hosts console commands only from a
  member's runtime `dependencies`, never its devDependencies. A hosted package's entities carry no `~defaults` marker its
  published types lack, and a package-base override no longer imports a field hatch it does not use.
- @stackra/app@0.17.2
  - @stackra/console@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/app@0.17.1
  - @stackra/console@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Minor Changes

- 4c6bf13: `stackra runway <command>` runs every Runway command (ADR 0529 decision 4): the same options, exit codes and `--json`
  output as the `runway` binary, which now prints a deprecation notice and stays only as an alias for one minor release.
  `@stackra/runway/node` exports `RUNWAY_COMMANDS`.

### Patch Changes

- @stackra/console@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/app@0.17.0

## 0.16.0

### Patch Changes

- 89d4633: The Encore deploy commit has no parent: it holds the source tree with the generated app, and its message names the
  source commit. Encore's remote refused the earlier deploy commit ("shallow update not allowed") because a CI checkout
  at depth 1 ends on a shallow boundary, and the product's history is not Encore's to hold.
- 08be546: `runway secrets sync` now carries the root runway's `secrets.gateway` names, the generated API gateway's
  secrets (ADR 0237), into Encore as one more entry, `gateway`, whenever a service member makes an Encore app.
  Before, only each member's own `secrets:` reached Encore, so a product whose only runtime secret is
  GATEWAY_VISITOR_SIGNING_KEY synced nothing.
- Updated dependencies [64cfc1d]
- Updated dependencies [5bf8ad3]
  - @stackra/app@0.16.0
  - @stackra/validation@0.16.0
  - @stackra/console@0.16.0
  - @stackra/config@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/app@0.15.0
  - @stackra/console@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- fda1d53: The `encore-cloud` provider pushes a deploy commit Encore can build. The generated app is gitignored, so apply now
  commits, on top of the source commit and in a temporary checkout, the service member's generated outputs, the
  workspace packages' build outputs, the member's `encore.app` (the member folder becomes the Encore app root) and a
  `tsconfig.json` whose `paths` mirror the member's `imports`, then force-pushes that commit to the environment's
  branch. Verify and rollback follow the pushed commit. A repository with no generated app pushes the source commit as
  before; one with two service apps is refused until they share one app root.
- @stackra/app@0.14.4
  - @stackra/console@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- 3ccf74a: A dry-run product build records the mobile checkout's `pnpm install` instead of running it, as it records the EAS
  builds: `stackra build --product --dry-run` stays a plan.
- 64e4840: The mobile job builds on the environment's EAS channel: `environments.<env>.mobile.channel` from the root runway
  picks the build profile and channel, and the app's `mobile.<app>.eas.channel` is the fallback. A staging deploy built
  on the app's production channel before.
  
  `mobile.<app>.eas.slug` names the EAS project's slug when it is not `<project>-<app>`, so an app built under a
  project created as `pay` (not `figentra-pay-pay`) passes EAS's slug check.
- @stackra/console@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/app@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/console@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/app@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- 857a7fb: The mobile job installs the template checkout before the EAS build: with no `node_modules`, it copies the product's
  `.npmrc` in and runs `pnpm install --ignore-workspace --no-frozen-lockfile --ignore-scripts` there, so EAS can load the
  config plugins `app.json` names (Pay staging failed on `react-native-bottom-tabs`).
- @stackra/console@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/app@0.14.1

## 0.14.0

### Minor Changes

- 54e05c6: `runway secrets sync <env> --from-env` reads each member's declared values from the job's environment, where `.github/actions/secrets-decrypt` put the product's sops scope (ADR 0525), instead of Infisical. A missing name fails before anything is written, and the error names the scope to decrypt. Everything else stays as it was: it writes only in a proved CI job, prints names only and writes each name to Encore once.

### Patch Changes

- @stackra/console@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/app@0.14.0

## 0.13.0

### Minor Changes

- dc4b3f0: Each product declares its operations in its root runway (the design of 2026-11-06).
  
  - **Tier.** `environments.<env>.tier` names one of `staging`, `launch` or `growth`, from the finance tiers. Production defaults to `launch` and every other environment to `staging`.
  - **Sizes.** The typed keys `shared.database` (`class`, `multiAz`, `storageGb`), `shared.cache` (`mode`, `class`, `nodes`) and `shared.network.natGateways` override the tier. `environmentSizesOf` resolves what an environment runs at, and `runway validate` refuses a t4g or m6g cache class in `me`.
  - **Alerts and routes.** `observability.alerts` covers error rate, p95 latency, budget, database CPU, connections and free storage, and cache memory and evictions. `observability.notify` sets the routes per severity: `oncall`, `email:`, `slack:<channel id>` or `linear:<team key>`. infra-observability applies the defaults (staging and production alarmed, critical to on-call) and returns both in its plan.
- 5d10209: `runway secrets decrypt --scope <scope> [--dir <dir>] [--names A,B]` (ADR 0525) runs inside a GitHub Actions job. It decrypts one figentra/secrets scope with the job's own Cloud KMS identity, reading the per-secret `<scope>/<NAME>.enc.yaml` ciphertext that `.github/actions/secrets-decrypt` downloaded. It masks every value and exports it into `GITHUB_ENV` for the steps after it. It prints names only, and refuses to run without `GITHUB_ENV`. Together with the shared action (Workload Identity login, a `gcloud storage cp` of the scope, then this command), it replaces every Infisical login step.
- 6e61084: A Worker's Custom Domains are runway settings (ADR 0519): `customDomains: [host]` on a `targets.cloudflare-workers` member, its defaults or an environment override. The renderer writes each host as a wrangler `routes` entry with `custom_domain: true`, and refuses a member whose `wrangler.jsonc` still holds `routes`.

### Patch Changes

- @stackra/console@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/app@0.13.0

## 0.12.0

### Minor Changes

- e36505c: A product's root runway opts in to the cloud estate figentra/infra vends (ADR 0524): `providers.aws.account: true` for its one AWS account and `providers.gcp.project: true` for its one GCP project, both false by default, with `providers.gcp.apis` naming the `*.googleapis.com` services infra enables. An environment's `region` fixes its cloud (me and eu run in AWS, ksa in Google Cloud), so `runway validate` refuses a ksa environment without `providers.gcp.project: true` and warns on an AWS account no me or eu environment uses. An environment's `cloud` is deprecated and warns. Runway exports `unusedCloudOptIns`.

### Patch Changes

- @stackra/console@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/app@0.12.0

## 0.11.1

### Patch Changes

- @stackra/console@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/app@0.11.1

## 0.11.0

### Minor Changes

- 46951df: The root runway carries the estate figentra/infra derives from (ADR 0524): `environments.<env>.region` (`me`, `eu` or
  `ksa`), which `runway validate` and `stackra validate --repository` require on a product's staging and production;
  `providers.aws.budgets.monthlyUsd` (default 300) beside the open thresholds; and `providers.cloudflare.records`, the
  non-Worker DNS records (verification TXT, MX, CAA) under a declared zone, an MX with its priority and only A, AAAA and
  CNAME proxied. `providers.aws.region` and `providers.aws.accounts` are deprecated: `runway validate` warns, and they go
  in the next release. Runway exports `checkEnvironmentRegion`, `deprecatedFields` and `RegionKey`.

### Patch Changes

- @stackra/console@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/app@0.11.0

## 0.10.0

### Minor Changes

- 4c0eead: `runway env check` (ADR 0173 amendment 2026-11-04, STA-2104): the names-only environment check. Every declared name
  (a member manifest's `env` rows, a member runway's `secrets:`, a workflow Infisical step's `secret-name:`) must have an
  Infisical home; a raw read of an undeclared name, an export-all step and a deploy secret no code declares are
  warnings. No login, never a value. The Quality Gate runs it on every pull request.
- 4749967: `runway env sync` is `runway secrets sync` under the ADR 0173 amendment of 2026-11-04 (STA-2104): an alias, not a
  second tool. The sync, the deploy plan and the Workers provider's secret read now take each member's
  manifest-declared names (gen's `env` rows, filtered by their environments) beside its runway `secrets:`, so a name
  declared in code reaches its runtime without a runway line. `readRunways` reads the names from each member's
  committed `stackra.manifest.json`.
- f511762: `runway env check --values --env <env>` and `runway env orphans <env>` (ADR 0173 amendment 2026-11-04, STA-2104).
  In a CI job its GitHub OIDC token proves, the value check reads each declared name from its Infisical home and checks
  it against its rules (missing, type, bounds, refused prefixes): an error in the deployed environment, a warning in its
  sibling non-production environments. It prints names, pass or the broken rule and at most a SHA-256 prefix, never a
  value. `env orphans` warns on Infisical names no code declares. `--project-id` takes the job's runtime project.
- ea40871: The `runway` binary runs on `@stackra/console` (ADR 0506 decision 8): `plan`, `deploy`, `promote`, `drift` and
  `secrets sync` keep their words, and ADR 0352's `rollback <sha>` (refuses the head of origin/main), `status [env]`
  (each GitHub environment's latest deployment record) and `validate` (schemas, placement, drivers and service
  requirements; exit 1 with each finding) are new. `--json` gives each command's data in the envelope, `runway help
  <command>` its help, and a usage error exits 2. `repositoryRoot` takes the folder to start from. The README lists
  every command.
- 0d65e3f: `runway drift [env]` compares what the `cloudflare-workers` provider renders from `runway.yaml` with what Cloudflare
  reports for each Worker (ADR 0519 decision 7, STA-1992), prints the settings that differ and exits 1 on any. It only
  reads, with `CLOUDFLARE_API_TOKEN_READ`. `CloudflareWorkersProviderDriver.drift` and `diffWorkerSettings` are the same
  check as code.
- 242ebe4: `checkDestinations(root)` refuses a destination or target block no driver serves (owner decision O8):
  destinations must be `encore-cloud`, `cloudflare-workers`, `eas` or `mintlify`, and target blocks one of
  those, `npm` or `electron-release` (the desktop feed origin builds read). `stackra validate` runs it on the
  root runway. Core's dev environment drops its `compose`, `vite-dev`, `expo-dev` and `mint-dev` lines.
- 242ebe4: Approvals and "CI only" are proved, never asserted (STA-2099 item 4). `proveGithubJob` asks the GitHub
  Actions runner for an OIDC token (audience `stackra-runway`), checks GitHub's RS256 signature, the issuer,
  the expiry and the repository, and, for an approval, that the job runs in that runway environment or in a
  GitHub environment `providers.github.environments` declares with reviewers. The deploy, promote and
  product deploy commands prove an environment's `deploy.approval` with it; `--approved` is still parsed
  and proves nothing. Reading runtime secrets from Infisical and `stackra mobile onboard --check|--live`
  need the proof instead of `GITHUB_ACTIONS=true`. A job needs `permissions: id-token: write`.
- 0d65e3f: The `cloudflare-workers` provider now renders each Worker's wrangler config from `runway.yaml` before it deploys
  (ADR 0519, STA-1989): the member's `wrangler.jsonc` stays the code facts, and the merged operational settings (the
  base, the preset, `defaults`, the member and its `environments.<environment>` entry) are added in wrangler's keys.
  `renderWranglerConfig` is exported from `@stackra/runway`, and a member may now set `environments`. `stackra
  validate` refuses an operational key (`compatibility_date`, `workers_dev`, `observability`, `routes` and the rest) in
  a new member's `wrangler.jsonc`; the four existing Workers are listed until they deploy through the provider.
- c4348cd: Runway's child-process helper is `runProgram` (was `runCommand`, file `run-program.function.ts`): a Command is a
  CLI command only (ADR 0294 d23), and `@stackra/console` exports `runCommand` (one symbol, one owner, d15). Behaviour
  unchanged. The duplicate-exports allowance for `runCommand` is gone.
- 0d65e3f: The `cloudflare-workers` provider now ships each Worker as a version (ADR 0519, STA-1990): `wrangler versions upload`
  with the commit as its message and the secrets on stdin, a smoke request routed to the version at 0% traffic by
  `Cloudflare-Workers-Version-Overrides` (a failure moves no traffic), then `wrangler versions deploy`. A member may set
  `rollout` (ascending percentages ending at 100); the `api` and `edge` presets use `[10, 50, 100]`, held five minutes
  per step, in production only. A version with a Durable Object migration goes out at 100%. The first deploy of a new
  Worker still needs one `wrangler deploy` by hand, since a version needs a deployment to split with. Rollback stays
  `wrangler rollback` to the recorded version id.
- 0d65e3f: `targets.cloudflare-workers` members are typed (ADR 0519, STA-1988): a member names a `preset` (`public-site`, `api`,
  `internal-tool`, `cache` or `edge`) and may set `compatibilityDate`, `compatibilityFlags`, `workersDev`, `previewUrls`,
  `observability`, `limits`, `cache`, `uploadSourceMaps` and `keepVars`; the target takes the same keys under `defaults`.
  `workerSettingsOf(target, member)` merges the built-in base, the preset, the defaults and the member, with the target's
  `compatibilityDate` as the fallback, and `WorkerPreset` is exported. An unknown preset or Worker key now fails the
  provider's parse. Nothing deploys differently yet; the renderer reads these in the next change.
- 0d65e3f: A root runway's `providers.cloudflare.zones.<zone>` takes the zone policy (ADR 0519, STA-1993): besides a plain id it
  takes `{ id, owner, plan, policy }`, closed, where `policy` is `baseline` or `strict` (Pro only), only the `owner` sets
  it, and an owner states its `plan`. `checkZoneOwners(runways)` reports a zone two root runways own. `zoneEdge` takes a
  `policy` and adds SSL Full (strict), TLS 1.3, Automatic HTTPS Rewrites, HSTS, DNSSEC and CAA records for Cloudflare's
  CAs; `strict` also turns bot protection on and throws on the Free plan. `cloudflareCoreStack` passes the zone's plan and
  policy through. A zone without a policy keeps today's settings. The DS record at the registrar stays the owner's.

### Patch Changes

- a15cacf: A `ref:` Cloudflare account id in `runway.yaml` (`providers.cloudflare.accountId: ref:cloudflare.accountId`) no longer
  reaches wrangler as the account. The deploy job resolves a `ref:`, so the product publish and the edge KV writer now
  leave the job's `CLOUDFLARE_ACCOUNT_ID` in place, and refuse before any upload or KV write when the job has none
  (`RunwayUnresolvedError` names the variable). A literal id is set as before. Runway exports the decision as
  `cloudflareAccountEnv` (STA-2124).
- 0d65e3f: The `cloudflare-workers` provider retries each smoke check (60 attempts, 10 s apart) while a new version or a new
  domain's certificate comes up, and a check can send `Authorization: Bearer` from a named variable. `smoke` is now a
  list of `{ url, bearer? }`, and `secrets` may be a map that reads a Worker secret from another variable
  (`TURBO_CACHE_TOKEN: TURBO_TOKEN`).
- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/app@0.10.0
  - @stackra/console@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- 2aeaec8: `writeDevFacts(root, lane)` in `@stackra/runway/node` writes `.stackra/dev/ports.json`, the file `readDevFacts` reads: each member runway's dev url, port, host, https, TLS files and Electron dev ports with the lane offset applied. `stackra dev` calls it before the member tool starts (lane from `STACKRA_LANE`, default 0). The app runway's `environments.<env>.desktop.devtools` is now read, so it leaves `RUNWAY_UNREAD_FIELDS` and its "Not read yet" schema note.
- 5030040: The runway host map now generates the edge Worker's routes (`surfaceHosts`, `edgeRoutes`): one `<host>/*` per surface host under a runway zone, beside the stack's own patterns. A bare `*/*` route is refused unless the zone lists `exclusions`, which become script-less routes. The CLI's runway ship probes every host of the map after a product publish and fails when one does not serve TLS.
- 93bb1e7: `buildProduct` writes a product's `surfaces.ops.contributes` as a declarative `ops` bundle (the contributions file and its manifest, targeting `ops@1`), and `publishProduct` uploads it and writes its canary or release row like any surface. The root runway schema no longer marks `surfaces.ops.contributes` and its fields "Not read yet", and the list of runway fields not yet read drops them.
- b0d6fcc: The Cloudflare Workers provider reads each Worker's secrets from Infisical (`readMemberSecrets`) when it is given the
  runways, and sends them to `wrangler secret bulk` on stdin, after every value is read and before anything ships (STA-606).
  `stackra deploy` gives it the runways when the root runway says `secrets.sync: on-deploy`; without them the provider
  still reads the deploy job's environment.
- 2e43c48: A service runway environment takes an `events` block for the cross-app event relay (ADR 0511, amendment of
  2026-11-02, STA-1910): `signingKey`, the secret name of the producer's signing key (default
  `STACKRA_EVENTS_SIGNING_KEY`, never a value); `keys`, its public keys, current first; and `subscribers`, each consumer's
  member key, inbox origin (`https`, or `http` to a loopback host) and the event wire names it takes. `schema/service.json`
  describes it.
- ca1614e: `checkRequires(root, service)` reports each `valkey` entry of a service runway's `requires` that no environment's cache driver serves, at `requires.<name>`; `stackra validate` (`checkRunwayFiles`) now runs it for every service runway against the root (STA-2049).
- bd3f314: A runway workload takes `command`, the container's arguments in place of the image's default, and `aliases`, which
  hand the image a variable of a Postgres resource it uses under the name it reads
  (`ZITADEL_DATABASE_POSTGRES_DSN: MAIN_DB_URL`). `runtimePlan` refuses an alias of a variable no used Postgres resource
  publishes, and `awsWorkloads` puts the arguments and each alias's SSM parameter in the task definition. Self-hosted
  ZITADEL, the first workload user, now plans in dev, staging and production (STA-1649).

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/app@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Minor Changes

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

### Patch Changes

- 02c47c3: The product publish runs wrangler with `CLOUDFLARE_ACCOUNT_ID` from `providers.cloudflare.accountId` (uploads and KV
  rows), and `stackra deploy --product` passes `appLinks` from `STACKRA_APPLE_TEAMS` (`team=ID,...`) and
  `STACKRA_ANDROID_CERTIFICATES` (`app=AA:BB|CC:DD,...`). `CommandRunner` options take an `env`.
- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/app@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/app@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/app@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/app@0.6.1

## 0.6.0

### Minor Changes

- 67dac91: `stackra deploy --env <environment>` now refuses an environment whose root `runway.yaml` declares
  `deploy.approval` unless `--approved` is passed (as `stackra deploy --product` already does), so it ships only from
  the CI job behind the owner's approval (ADR 0468). A dry run still plans without it. It also runs Runway's `deploy()`
  inside `withDeployLock`, so two deploys of one environment never overlap on one host; the new `fileDeployLock(directory)`
  in `@stackra/runway/node` is that lock (a lease file renewed while the work runs; an ended lease is taken over). Across
  CI runners the caller workflow's `concurrency` group stays the lock (STA-1969).
- 0183006: `runway secrets sync <env> [--dry-run]` syncs each service's declared secrets from Infisical into its Encore Cloud
  environment with `encore secret set`, the value on stdin (STA-606). The sync prints names only, reads every value
  before it writes anything, refuses one Encore name with two values, and reads values only in a CI job; `--dry-run`
  reads nothing. `readMemberSecrets` (exported from `./node`, with `readRunways`, `secretSyncPlan`, `syncSecrets` and
  the `DeployRunways` and `SecretSyncEntry` types) returns one member's values in memory only, for the Workers provider's
  versions upload (STA-1990). A Worker's secrets stay with the Workers provider; EAS waits for STA-2009.
- a736fb5: The root runway's `edge`, `release`, `observability` and `providers.github` blocks are closed objects: a misspelt key
  or an out-of-range value now fails `parseRunway("root", …)` with its path instead of passing silently. Each mirrors
  its owner's keys and value rules (infra-cloudflare, infra-observability, infra-github) without defaults, and the
  owners still parse their own block. Both copies of the root JSON Schema carry the same shape.
- b74c373: The root runway's `targets` are typed: the nine destinations Runway knows (`encore-cloud`, `cloudflare-workers`,
  `aws-ecs`, `compose`, `helm`, `eas`, `electron-release`, `mintlify`, `npm`) are closed objects with the keys the
  repositories use, so a misspelt key such as `eas.ota.rolout` now fails `parseRunway` and the JSON Schema instead of
  passing silently; a secret value in `mintlify.adminKey` (a NAME) fails too. Any other destination name stays open, and
  each provider still parses its own settings. `schema/root.json` and the canonical `tools/schemas/runway-root.schema.json`
  carry the same shape (STA-1975).

### Patch Changes

- 2ed03e2: The 32 runway fields that the repositories set but nothing reads yet now say so in their JSON Schema description, with
  the work that will read them ("Not read yet (Runway plan PR 12, STA-2001)"); `environments.*.deploy.gate` is marked a
  deprecated alias of `release.gate`. No field is removed and parsing is unchanged. `@stackra/repo-checks` adds the
  `runway-unread-fields` structure check (`checkRunwayUnreadFields`, `RUNWAY_UNREAD_FIELDS`): it fails when the list and
  the schema notes disagree, or when the runway, CLI, gen or infra sources read a field still listed as not read.
- @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0
  - @stackra/app@0.6.0

## 0.5.1

### Patch Changes

- @stackra/app@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Minor Changes

- f7321ea: Add the `cloudflare-workers` provider (STA-1921, ADR 0352 decision 1). `CloudflareWorkersProviderDriver` in
  `@stackra/runway/node` deploys every Worker member listed in `targets.cloudflare-workers.members` that ships under the
  target's kind. For each member it builds with turbo and puts the real binding ids (by environment variable name) into
  `wrangler.jsonc`, restoring the file afterwards. It then applies the D1 migrations and runs
  `wrangler deploy --message <sha>` with the named vars. Last, it sets the named secrets with `wrangler secret bulk`, on
  stdin only. `current` reads the commit back from `wrangler deployments list`, `verify` also checks each member's smoke
  URL, and `rollback` returns each member to its recorded version. `CommandRunner` takes an optional `input` for
  standard input, and `deploy()` takes an optional `kinds` filter.

### Patch Changes

- @stackra/app@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Minor Changes

- d065062: Add a local edge for a built web surface (STA-1676). `@stackra/runway`: `LocalEdgeKvDriver`, a file-backed
  `EdgeKvWriter`; `previewServe`, which writes the bundle's `release:` and the shell's `shell:` rows into it with every URL
  on its own origin and serves on 127.0.0.1 as the edge Worker does (the shell page with its import map and startup
  record, the bundle and shell files, and an API proxy for `/api` or given prefixes); `renderShellPage`; and `releaseOf`,
  now shared with `publishProduct`. `@stackra/cli`: `stackra preview serve --surface <key> [--port] [--api]
  [--api-prefix] [--region]`.

### Patch Changes

- 1a09488: Two surfaces whose hosts resolve to one name in an environment are refused as `host_collision`, naming the host, the
  environment and both surfaces: `checkHosts(root)`, applied by `parseRunway("root")` (so `stackra validate` and
  `runway plan` fail) and by `platformRows`, where the second surface used to overwrite the first one's edge KV row
  (STA-1796).
- d63eb09: `deployPlan` gives each member's runtime secrets their own folder, `<runtime path>/<member>` (for example
  `/runtime/web`), as ADR 0512 and ADR 0371 decision 3 require (STA-1867).
- 2e94f1e: The shell release row now carries the shell's own stylesheets (STA-1681): `shellReleaseOf` adds `css` from
  `dist/shell.json` as URLs on the asset store, so the edge Worker's page (and the local edge's) links them before the
  bundle's.
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/config@0.4.0
  - @stackra/app@0.4.0

## 0.3.0

### Minor Changes

- ae08e09: Add the `runway` binary (`plan`, `deploy`, `promote`, `--dry-run`), moved unchanged from the repository's
  `pnpm runway` script; `pnpm runway` is now its alias.
- 4ed7315: Add the smoke step after a preview deploy (STA-265): `smokePreview` checks every web surface at its canonical preview
  host and every mobile app on each platform it has a build for, through the `SmokeDriver` port, and throws
  `RunwaySmokeFailedError` with every result when one fails, so promotion is blocked; `only` keeps the targets one CI job checks. Drivers: `PlaywrightSmokeDriver`
  (the page loads, renders its first screen, raises no console or page error and no critical axe violation; Playwright
  and axe are optional peers from `catalog:e2e`), `MaestroSmokeDriver` (the mobile launch check) and the placeholder
  `ElectronSmokeDriver` for desktop. The mobile launch check: `launchCheckJob` installs a Release simulator build on
  the iOS simulator or the Android emulator and runs the template line's Maestro flows with the app's store id as
  `APP_ID`, writing a JUnit report and screenshots to `.stackra/launch-check/<app>/<platform>/`; `runLaunchCheck` runs
  that list and fails at the first failing flow. Defaults live in `LAUNCH_CHECK_DEFAULTS`. `easJsonOf` adds a
  `simulator` build profile, shared by the launch check and the capture job.
- d53babc: Add `resources` and `workloads` to the root runway, `environments.<env>.limits.monthly`, and `uses` on service runways
  (STA-1641, ADR 0493). A resource is `postgres` (RDS or Aurora, a major version), `queue`, `topic`, `cache` or `bucket`
  with a size per environment; Kafka, OpenSearch and SES are reserved and refused. A workload is a container pinned by
  digest with a port, health path, `internal` or `public` exposure, the resources it uses, public env, secret names, a
  size and task count per environment, and a required reason; a `uses` that names no resource is refused. Adds the
  `ResourceKind` and `ResourceSize` enums and the canonical schema copies.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [d5b5411]
  - @stackra/app@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Minor Changes

- 3e4c408: `capabilityConfig` now always lists `com.google.android.gms.permission.AD_ID` in `blockedPermissions`, so a build does
  not declare the advertising id that Play Services merges in. An app keeps it only by enabling a template capability
  (an ads or attribution flag) whose `android.permissions` lists it (STA-1577).
- a4b8844: Add mobile onboarding (STA-1623, ADR 0482). `@stackra/runway`: `onboardMobile` runs thirteen idempotent steps that take
  a product's mobile app from nothing to store-ready (store ids from the product key, EAS project, Apple bundle id and
  capabilities, Google Cloud project, Firebase apps and config files, Analytics link, Sentry project, EAS-managed signing,
  the FCM v1 key written blind to Infisical and handed to EAS, store key names, the Play app and its manual first upload),
  behind the new `AppleDeveloper`, `PlayConsole`, `ExpoProjects`, `GoogleCloud`, `Firebase`, `SentryProjects` and
  `VaultWriter` ports with real and memory drivers; `mobileIdsOf`, `easJsonOf`, `toolVersionOf`; the root runway's
  `mobile.<app>` gains `eas.owner`, `google` and `sentry`. The mobile job writes `eas.json` with the exact toolchain pins
  and copies the Firebase config files; `EasProviderDriver` gains `submit` and `platformOf`; `deployProduct` gains
  `mobileOnly` and holds an Android build back while Play has no release. `@stackra/cli`: `stackra mobile onboard
  [--app] [--check|--live]` and `stackra deploy --product --mobile-only`.
- d37c08f: Add `mobile.<app>.signIn.social`, the app's social sign-in providers. A non-empty list without `apple` is refused (App
  Store guideline 4.8), and with `apple` `expoConfigOf` sets `usesAppleSignIn` and the
  `com.apple.developer.applesignin` entitlement.

### Patch Changes

- Updated dependencies [20eea53]
- Updated dependencies [9085c41]
  - @stackra/app@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 62c7ae1: Pool budget wiring and a direct URL (ADR 0473, stackra-254). `DatabaseConfig.pool` (`max`, `min`, `idleTimeout`)
  sizes the pool of one instance and `PostgresDatabaseDriver.connect({ pool })` hands it to MikroORM for the primary and
  each replica. The generated boot passes it, with `DATABASE_POOL_MAX` over `max`; runway's `poolMaxOf` gives that share
  of the service's `poolBudget`. The migration and seed runners connect with `directDatabaseUrl()`
  (`DATABASE_DIRECT_URL`, else `DATABASE_URL`), so they never go through a transaction-mode proxy.
- 37e1aa8: Docs site target (stackra-176): gen assembles a docs app's Mintlify root into `.stackra/site` from a typed `DocsConfig`
  (pages in `src/docs`, assets in `src/assets`, snippets in `src/snippets`) with the `docs_*` refusals; `stackra
  dev|build|lint` run Mintlify in the generated site; runway's `MintlifyProviderDriver` (now a `Driver(RunwayProvider)`,
  so runway depends on `@stackra/container`) publishes it as an orphan commit to `targets.mintlify.branch`.
- a1eb70f: A product with no app members builds and deploys from its CI: `stackra build --product [--dry-run]` builds every
  surface's extension bundle against its shell line's import map and every mobile app's EAS build, and writes
  `dist/product/build.json`; `stackra deploy --product --env <environment>` publishes the bundles and host rows, lists
  the landing seeds, submits the mobile builds, and waits on the environment's approval (`--approved`). Runway adds
  `buildProduct`, `deployProduct`, `workspacePackages` and `exportSourceOf`; the mobile job takes `buildOnly` and `packages`.
- 3ccd0ab: `./node` gains the brand step and the store-screenshot capture job (ADR 0441 as amended, D17 and D19).
  `runBrandStep` runs `@stackra/brand-kit` in CI per web surface, per mobile app and per white-label scope, each under
  `.stackra/brand`, and `committedBrandOutputs` fails the step when a file a kit asset manifest lists is committed.
  `screenshotCaptureJob` defines the simulator capture of every captioned screen per locale with demo data, writing where
  the kit's store frames read, and `runScreenshotCapture` runs it on a Mac CI runner. Defaults live in
  `BRAND_STEP_SETTINGS` and `SCREENSHOT_CAPTURE_DEFAULTS`.
- 769adee: Add `withDeployLock(root, environment, lock, work, ttl?)`, the `DeployLock` type and `RunwayLockedError` (ADR 0435): one
  apply per environment at a time (a deploy, promotion, rollback or settings promotion) under the key
  `runway:deploy:<project>:<environment>`, held through the caller's `@stackra/locking` `Locks`; a held lock refuses at once.
- 4135a5a: Add the deploy path (ADR 0400): the `RunwayProvider` port with `deploy`, `promote` and `rollback` over `deployTargets`
  (kinds in build order, regions in release order, then dedicated tenants), the `EncoreCloudProviderDriver` and
  `EasProviderDriver` with `runCommand`, `RunwayDeployFailedError` and `DeployKind`; the root runway gains
  `environments.<env>.cloud` (replacing `providers.gcp.environments`) and `environments.<env>.dedicated`, which
  `checkRegions` checks, and `regionsOf` takes explicit region keys.
- 29c2d3e: `./node` gains the mobile job (ADR 0439): `runMobileJob(request)` builds one app of the root runway's `mobile` from a
  checkout of its OS template line, started by a merge or, with a `variant`, by an OS event for a scope (white-label).
  It checks the store accounts and the white-label mode, refuses a white-label build under the platform's Apple account
  until `<store>/apple-guidelines.json` records guidelines 4.2.6 and 4.3 as passed, writes the Expo `app.json` (runway
  identity, runtime version from the template line, EAS project) and `expo.autolinking.exclude`, and starts `eas build`
  through `EasProviderDriver`. `capabilityConfig(catalogue, flags)` turns the template's `capabilities.json` into the
  plugins to run and the modules, plugins, Info.plist keys, entitlements and Android permissions to strip, refusing a
  flag the line does not offer. New types `MobileApp`, `MobileCapability`, `ExpoPluginEntry`, `MobileCapabilityConfig`,
  `MobileStoreAccount`, `MobileVariant`, `MobileJobRequest`, `MobileJobResult`.
- 2787c1e: Add `@stackra/runway`, runway format version 3 (ADR 0296): the root, app and service runway schemas, which accept and
  refuse what the canonical `tools/schemas/runway-*.schema.json` do (member runways refuse every root key, a dedicated
  resource needs a reason, `requires` engines are `postgres`, `valkey`, `s3` and `sns-sqs`, a grouped topology needs
  groups); `parseRunway`, `checkPlacement` (every service member placed exactly once in a grouped environment),
  `runwayJsonSchema` and the shipped `schema/{root,app,service}.json`, byte copies of the canonical files; the readers
  `baseUrlOf`, `devPorts` and `updateFeed` over the resolved runway facts (`.stackra/dev/ports.json`, or the
  `__STACKRA_RUNWAY__` a bundle carries), folded in from the old `./ports` entry; and `./node` with `definesFor`,
  `devServer` (folded in from the old `./vite` entry) and `readRunway`.
- 8d304d6: Add preview databases per pull request (ADR 0238 decision 1). `previewDatabaseOf(root, branch)` reads
  `environments.preview.shared.database` (`from: seed-pack | branch`, `profile`, `branch: { provider: neon, project,
  parent }`): by default a fresh database seeded with `previewSeedStep` (`stackra seed-pack <product> --profile demo --env
  preview`); with `from: branch` a Neon branch `preview-<git branch>`. New `PreviewDatabaseBrancher` port and
  `PreviewDatabaseSource` enum in `.`, and `NeonPreviewDatabaseDriver` in `./node`, which creates, connects to and deletes
  the branch with `neonctl`.
- e344058: Add the edition sections of ADR 0335: the root runway's `product` (the product key and, for an edition, `edition.of`
  and its version range) and an app member's `brands` (key, name, tokens overlay path, app and bundle ids), in the zod
  schemas and the published JSON schemas. `definesFor` carries both into the bundle's facts, and `productOf()` and
  `brandsOf(member)` read them.
- a183131: `./node` gains the publish step (ADR 0436, 0437; app-shells 4.2, 5.3, 15.7, 16.3, 16.4, 16.7). `publishProduct`
  uploads each web surface's built extension bundle to R2, writes the platform `host:` rows (canonical host, D2) and the
  app-link `wellknown:` files, and starts a `canary:` on the internal and demo scopes (D6), or writes `release:` on a
  first release; it refuses a bundle whose `targets` the edge does not serve and an ops contribution without a second
  reviewer. `publishShell` puts a shell release on the `shell:<surface>:<line>` canary list; `promoteCanary` promotes,
  holds or rolls back a canary on its health (`canaryVerdict`: a timer alone never promotes);
  `checkShellCompatibility` builds every product against the next shell's import map. `WranglerEdgeKvDriver` and
  `EdgeKvConfig` write the edge KV copy; every threshold and window is in `EDGE_PUBLISH_SETTINGS`. Adds the
  `@stackra/app` dependency for the `EdgeKvWriter` port.
- fbf8fa4: Add the cloud and region dimensions of ADR 0354 to the root runway: a top-level `regions` map (each with its `cloud`,
  `aws` or `gcp`, cloud `location`, `account` and `jurisdiction`), `providers.gcp`, and an environment's `regions` in
  release order; `RunwayCloud`, `checkRegions` and `regionsOf`. The shipped `schema/root.json` carries the same change;
  copy it to `tools/schemas/runway-root.schema.json`.
- 4ea8dd0: The root runway gains `surfaces` (each web surface's shell line, preset, packages, hosts with one canonical, and a
  landing site's `content`; `ops` holds only a declarative `contributes`, so a component, entry, script or module-path
  block fails) and `mobile` (template line, packages, `assets` and `store` paths under `assets/`, identity, capability
  flags, tablet, store accounts, EAS project and per-tenant `whiteLabel`), ADR 0441 and 0439. `environments.dev.lanes`
  gains the repository index table (`repos`, no index shared) and `worktrees`; `checkPorts(root, members)` and `PortIssue`
  report every duplicate effective dev port across the lanes, naming both owners (STA-863). An app runway's
  `release.mobile.whiteLabel` takes `true` or the `whiteLabel` block. The shipped `schema/root.json` and `schema/app.json`
  carry the same change, byte-identical to `tools/schemas/runway-root.schema.json` and `runway-app.schema.json`.
- 3a5d71d: Add the template line step: `checkoutLine` resolves a root runway line (`os/mobile@3`) to the highest release of its
  package on the registry (`<scope>/<owner>-<name>@<major>.x.y`, ADR 0481) or a local checkout and unpacks it into a
  folder, optionally as a git checkout; `shellReleaseOf` answers a checked-out shell's edge release from its
  `dist/shell.json`. `runMobileJob` takes `line` to check the template out itself and commit the config it writes, and
  `sha` is optional then. `expoConfigOf` writes the enabled flags to `extra.capabilities`. Dry runs: `dryRunCommand`
  records every command and `DryRunEdgeKvDriver` keeps the KV rows in memory.
  `prepareMobileDev` prepares a product mobile app's local run: the template line checked out into
  `.stackra/mobile/<app>`, its config and capabilities written, the product packages' `./native` entries listed for the
  template and its installed `node_modules` linked.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- d19a3d5: The `encore-cloud` provider's verify reads `GET <origin>/readyz` after the branch check when the environment's (or
  region's) `encore` block names an `origin` (STA-1385): 200 is up, anything else or a failed request is down, never a
  throw. Without an origin it checks the branch only, as before. The HTTP client is the driver's `fetch` field.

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
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- c927e35: The root runway accepts a `providers.gcp.projects` entry as an object such as `{ id, number }` as well as a plain
  value or `ref:`, so a root runway can carry the project shape `@stackra/infra-gcp` checks (ADR 0401). The shipped
  `schema/root.json` carries the same change; copy it to `tools/schemas/runway-root.schema.json`.
- Updated dependencies [854d7a9]
- Updated dependencies [28aa224]
- Updated dependencies [c547718]
- Updated dependencies [1821909]
- Updated dependencies [99321e1]
- Updated dependencies [2787c1e]
- Updated dependencies [d72a734]
- Updated dependencies [1a7597c]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [c526bed]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/app@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
