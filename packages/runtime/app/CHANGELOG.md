# @stackra/app

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/clients@0.39.0
  - @stackra/database@0.39.0
  - @stackra/navigation@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/cache@0.39.0
  - @stackra/csp@0.39.0
  - @stackra/identity@0.39.0
  - @stackra/scope@0.39.0
  - @stackra/settings@0.39.0

## 0.38.0

### Minor Changes

- a77a7f3: Step-up measures the person behind the call (ADR 0406, amendment of 2026-12-09; STA-3978, audit finding F1).
  `CallAuthenticator` now derives the call's assurance (`amr`, `auth_time` and the level `assuranceOf` gives under
  `IdentityConfig.assuranceByMethod`) from the verified user token, or from a service's forwarded user token, and answers
  it as `CallAuthData.assurance`; `serveGuardedCall` and `servedCallOptions` add it to the call options, and
  `serveTypedCall` reads it back from the host's auth data (`authDataAssurance`). A user who stepped up now reaches
  `stepUp` actions, which every user was refused before. The pipeline routes a `stepUp` action by caller
  (`stepUpRoute`): a user, or a machine acting for a user, is measured; an agent runs only through a person's approval;
  a job or the system is not asked; a service, API client, webhook or anonymous caller alone is refused `forbidden`
  unless the action lists its kind in the new `stepUpExemptActors` option (`service`, `api_client` or `webhook` only,
  beside a `stepUp` level). `identity.operator.bootstrap`, `identity.session.end_user`, `identity.login_policy.set` and
  `privacy.hold.release` list `service`. See the 0.38 upgrade note, "Step-up".

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
- Updated dependencies [ad1a2b8]
  - @stackra/identity@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/navigation@0.38.0
  - @stackra/scope@0.38.0
  - @stackra/settings@0.38.0
  - @stackra/clients@0.38.0
  - @stackra/database@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/cache@0.38.0
  - @stackra/csp@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/clients@0.37.1
  - @stackra/database@0.37.1
  - @stackra/navigation@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/i18n@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/cache@0.37.1
  - @stackra/csp@0.37.1
  - @stackra/identity@0.37.1
  - @stackra/scope@0.37.1
  - @stackra/settings@0.37.1

## 0.37.0

### Minor Changes

- 32bd94a: The runtime now emits the series the service-level objectives read (STA-2854, ADR 0184 decisions 1 and 3). `Metrics.histogram` takes optional `HistogramOptions` (a unit and explicit bucket bounds), and `@stackra/contracts` exports `HTTP_SERVER_DURATION` (`http.server.request.duration`, seconds, the semantic-convention bounds). `OtlpMetricsDriver` buckets a histogram by the bounds its first recording advises and writes the advised `unit`, so Prometheus names it `http_server_request_duration_seconds`; unusable bounds fall back to the default. `serveGuardedCall` (`@stackra/app/server`) records every answered call in that histogram with `http.request.method`, `http.route` and `http.response.status_code` (429 for a rate-limited call, 500 for one that throws) when given `metrics`, and the generated HTTP adapter hands it the bound `Metrics`. `prometheusSloRules` adds a `SloIndicatorMissing` warning per objective (the series absent for 15 minutes) and `PrometheusAlertingRule` an optional `for`; burn rates are never scaled below 1, so a short window no longer opens a ticket for a service inside its budget. The integration fixtures run the pinned collector and Prometheus as binaries when `STACKRA_OTELCOL_BIN` and `STACKRA_PROMETHEUS_DIR` name them, and an end-to-end test proves served calls reach the rules through a real collector and Prometheus.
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

### Patch Changes

- 71615e0: The Worker `createApp` of `@stackra/app/worker` now loads React Router (an optional peer) at the first request instead of at module load, and makes its request handler once per isolate. Every Workers service's generated entry imports `createWorkerService` from the same subpath and declares no React Router, so wrangler's bundler refused it: `stackra dev` and the Workers bundle of a new `stackra create --target workers` app stopped at `Could not resolve "react-router"` (STA-3765). A web app that calls `createApp` has React Router installed and bundles it as before.
- 23f9404: The AI parts are generic now: Stackra names no product's assistant (STA-3880). Every `Tamo*` name is renamed to
  `Assistant*` in the same release, with no deprecated alias, so update your imports when you bump. Stackra keeps one
  neutral default (neutral words, a neutral mark, `--assistant-*` colours on the accent's hue), and a product gives its
  assistant its own name, mark and words once with the new `AssistantIdentityProvider` (both `@stackra/ui` entries), or
  with the same `mark` and `text` props on `AssistantProvider` (`@stackra/ai/react`).
  
  **Exports** (`@stackra/ui` contracts, `./react`, `./native`; `@stackra/ai` contracts and `./react`):
  
  | Before                         | Now                                 |
  | ------------------------------ | ----------------------------------- |
  | `MockTamoClientOptions`        | `MockAssistantClientOptions`        |
  | `TamoActionItem`               | `AssistantActionItem`               |
  | `TamoActionKind`               | `AssistantActionKind`               |
  | `TamoAnswerPart`               | `AssistantAnswerPart`               |
  | `TamoArtifactPart`             | `AssistantArtifactPart`             |
  | `TamoAskBox`                   | `AssistantAskBox`                   |
  | `TamoAskBoxContractProps`      | `AssistantAskBoxContractProps`      |
  | `TamoAskBoxProps`              | `AssistantAskBoxProps`              |
  | `TamoButton`                   | `AssistantButton`                   |
  | `TamoButtonContractProps`      | `AssistantButtonContractProps`      |
  | `TamoButtonProps`              | `AssistantButtonProps`              |
  | `TamoChartCell`                | `AssistantChartCell`                |
  | `TamoChartKind`                | `AssistantChartKind`                |
  | `TamoChartPart`                | `AssistantChartPart`                |
  | `TamoChartSeries`              | `AssistantChartSeries`              |
  | `TamoClient`                   | `AssistantClient`                   |
  | `TamoCollectionTools`          | `AssistantCollectionTools`          |
  | `TamoCollectionToolsProps`     | `AssistantCollectionToolsProps`     |
  | `TamoContext`                  | `AssistantContext`                  |
  | `TamoDataPartType`             | `AssistantDataPartType`             |
  | `TamoDraftReview`              | `AssistantDraftReview`              |
  | `TamoDraftReviewContractProps` | `AssistantDraftReviewContractProps` |
  | `TamoDraftReviewProps`         | `AssistantDraftReviewProps`         |
  | `TamoFieldHint`                | `AssistantFieldHint`                |
  | `TamoFormPart`                 | `AssistantFormPart`                 |
  | `TamoGhostText`                | `AssistantGhostText`                |
  | `TamoGhostTextContractProps`   | `AssistantGhostTextContractProps`   |
  | `TamoGhostTextProps`           | `AssistantGhostTextProps`           |
  | `TamoKpiMetric`                | `AssistantKpiMetric`                |
  | `TamoKpiPart`                  | `AssistantKpiPart`                  |
  | `TamoLauncher`                 | `AssistantLauncher`                 |
  | `TamoLauncherContractProps`    | `AssistantLauncherContractProps`    |
  | `TamoLauncherProps`            | `AssistantLauncherProps`            |
  | `TamoMark`                     | `AssistantMark`                     |
  | `TamoMarkContractProps`        | `AssistantMarkContractProps`        |
  | `TamoMarkProps`                | `AssistantMarkProps`                |
  | `TamoMarker`                   | `AssistantMarker`                   |
  | `TamoMarkerContractProps`      | `AssistantMarkerContractProps`      |
  | `TamoMarkerProps`              | `AssistantMarkerProps`              |
  | `TamoMenu`                     | `AssistantMenu`                     |
  | `TamoMenuContractProps`        | `AssistantMenuContractProps`        |
  | `TamoMenuProps`                | `AssistantMenuProps`                |
  | `TamoMetricFormat`             | `AssistantMetricFormat`             |
  | `TamoPanel`                    | `AssistantPanel`                    |
  | `TamoPanelContractProps`       | `AssistantPanelContractProps`       |
  | `TamoPanelProps`               | `AssistantPanelProps`               |
  | `TamoPartData`                 | `AssistantPartData`                 |
  | `TamoPartKind`                 | `AssistantPartKind`                 |
  | `TamoProvider`                 | `AssistantProvider`                 |
  | `TamoProviderProps`            | `AssistantProviderProps`            |
  | `TamoQuestionChoice`           | `AssistantQuestionChoice`           |
  | `TamoQuestionPart`             | `AssistantQuestionPart`             |
  | `TamoReportPart`               | `AssistantReportPart`               |
  | `TamoReportSection`            | `AssistantReportSection`            |
  | `TamoReviewContext`            | `AssistantReviewContext`            |
  | `TamoRunContext`               | `AssistantRunContext`               |
  | `TamoScope`                    | `AssistantScope`                    |
  | `TamoSetting`                  | `AssistantSetting`                  |
  | `TamoSettings`                 | `AssistantSettings`                 |
  | `TamoSlot`                     | `AssistantSlot`                     |
  | `TamoStatus`                   | `AssistantStatus`                   |
  | `TamoStatusContractProps`      | `AssistantStatusContractProps`      |
  | `TamoStatusLine`               | `AssistantStatusLine`               |
  | `TamoStatusLineProps`          | `AssistantStatusLineProps`          |
  | `TamoSuggestionsPart`          | `AssistantSuggestionsPart`          |
  | `TamoTableCell`                | `AssistantTableCell`                |
  | `TamoTableColumn`              | `AssistantTableColumn`              |
  | `TamoTablePart`                | `AssistantTablePart`                |
  | `TamoTasks`                    | `AssistantTasks`                    |
  | `TamoWidgetRefPart`            | `AssistantWidgetRefPart`            |
  | `createMockTamoClient`         | `createMockAssistantClient`         |
  | `resolveTamoEnabled`           | `resolveAssistantEnabled`           |
  | `useTamo`                      | `useAssistant`                      |
  | `useTamoSlot`                  | `useAssistantSlot`                  |
  | `useTamoTask`                  | `useAssistantTask`                  |
  
  New: `AssistantIdentityProvider` and `AssistantIdentityProviderProps` (both entries), and the contracts
  `AssistantIdentity`, `AssistantIdentityProviderContractProps`, `AssistantText`, `AssistantMarkSlot` and
  `AssistantMarkState`. `AssistantProviderProps` takes `mark` and `text`. `AssistantMark` takes its own `mark`, which wins.
  
  **Parts and slots** (folders, `data-slot` values, showcase slugs and playground routes, web and native):
  `tamo-ask-box` → `assistant-ask-box`, `tamo-panel` → `assistant-panel`, `tamo-launcher` → `assistant-launcher`, `tamo-ghost-text` → `assistant-ghost-text`, `tamo-draft-review` → `assistant-draft-review`, `tamo-field-assist` → `assistant-field-assist`, `tamo-status-line` → `assistant-status-line`, `tamo-menu` → `assistant-menu`, `tamo-marker` → `assistant-marker`, `tamo-button` → `assistant-button`, `tamo-collection-tools` → `assistant-collection-tools`, `tamo-mark` → `assistant-mark`. The showcase entries `free/tamo-*` are `free/assistant-*`.
  
  **Chat data parts** (`@stackra/ai`, on the wire): `data-tamo-<kind>` → `data-assistant-<kind>` for every kind (`table`,
  `chart`, `kpi`, `form`, `question`, `suggestions`, `report`, `answer`, `artifact`, `widget_ref`). A host's AI service
  sends the new names from this release on.
  
  **Words** (`ui` catalogue, seven locales): the `tamo` group is `assistant` (`ui::tamo.*` → `ui::assistant.*`), and
  `ui::shortcuts.ask_tamo` is `ui::shortcuts.ask_assistant`. The words are neutral ("Ask AI", "AI draft", "Working…");
  a product's own words come through `AssistantIdentityProvider`'s `text`.
  
  **Tokens** (`@stackra/tokens`, both themes, web and native): `tamo-glow-start` → `assistant-glow-start`,
  `tamo-glow-mid` → `assistant-glow-mid`, `tamo-glow-end` → `assistant-glow-end`, `tamo-shimmer` → `assistant-shimmer`,
  `tamo-mark` → `assistant-mark`, `tamo-mark-eyes` → `assistant-mark-glyph`, `tamo-name` → `assistant-name` (so
  `--tamo-*` → `--assistant-*`, `--color-tamo-*` → `--color-assistant-*`, and the motion step `--duration-tamo-shimmer` /
  `--ease-tamo-shimmer` → `--duration-assistant-shimmer` / `--ease-assistant-shimmer`). Their values move to the
  accent's hue (252) at the same lightness, so contrast holds; a product's theme layer sets its own.
  
  **Mark.** `AssistantMark` draws a neutral rounded tile with a four-point spark: it pulses while working (still under
  reduced motion) and flattens to a bar on error. The previous character tile moved to the product that owns it.
  
  The other packages only change comments and test fixtures that named the product.
- 4c69ecf: `@stackra/cli` no longer installs the `@stackra/app` runtime (STA-3917, owner ruling "slim the cli"). `pnpm dlx @stackra/cli` used to pull in the app runtime and everything under it (CSP, cache, database, notifications' dependencies) for a handful of names. Counted from the lockfile, the CLI's production closure drops from 450 packages (66 workspace packages, 9 of them runtime) to 244 (19 workspace packages, none runtime).
  
  - The CLI signs dev tokens itself: `stackra dev`, `stackra dev token` and the console line of `stackra dev` use the CLI's own copy of the dev issuer's facts and signer. `@stackra/app` keeps the verifier; a parity test holds the two equal, and a CLI-made token is still checked against the app's `verifyCallToken`.
  - `EdgeKvPrefix` and the `EdgeKvWriter` port moved from `@stackra/app/contracts` to `@stackra/contracts`. `@stackra/app/contracts` re-exports both, so existing imports keep working, and a driver bound to the port resolves as before; the port's manifest key is now `contracts.EdgeKvWriter`. `@stackra/runway` no longer depends on `@stackra/app`.
  - A new CLI test counts `@stackra/cli`'s production dependency closure from `pnpm-lock.yaml` and fails when it holds a runtime package or grows past `CLI_INSTALL_BUDGET.packages`.
  
  ADR 0282 is amended (2026-12-09: the slim CLI).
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
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [5045381]
- Updated dependencies [7919c68]
- Updated dependencies [26f603e]
- Updated dependencies [5a3cd4b]
- Updated dependencies [86f49d2]
- Updated dependencies [cca6ea8]
- Updated dependencies [f3d66e6]
- Updated dependencies [8fb3079]
- Updated dependencies [dc08eed]
- Updated dependencies [1d39530]
- Updated dependencies [b78ff0c]
- Updated dependencies [01d434b]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [ff37f93]
- Updated dependencies [57cf299]
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/identity@0.37.0
  - @stackra/settings@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/csp@0.37.0
  - @stackra/cache@0.37.0
  - @stackra/clients@0.37.0
  - @stackra/scope@0.37.0
  - @stackra/navigation@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/i18n@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/clients@0.36.1
  - @stackra/database@0.36.1
  - @stackra/navigation@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/cache@0.36.1
  - @stackra/csp@0.36.1
  - @stackra/identity@0.36.1
  - @stackra/scope@0.36.1
  - @stackra/settings@0.36.1

## 0.36.0

### Patch Changes

- cb6eb77: Under `stackra dev`, the dev token now acts in a dev tenant by default, so a fresh app's tenant-owned writes work
  (STA-2829, found by the create smoke test: `POST /app/notes` answered 500, `Value for Note.tenantId is required`).
  `stackra dev` names the workspace's dev scope (the seeded dev user's id under the `scp_` prefix, so nothing is stored)
  in the dev key set (`stackra_dev_scope`), which `devSignInScope` (new, `@stackra/app/server`) reads. The generated
  boot of a service with `@stackra/iam`, `@stackra/app`, `@stackra/scope` and `@stackra/tenancy` adds that node under the
  root at the tenant level (`seedDevTenant`, new, `@stackra/tenancy/node`, over `seedScopeNode`, new,
  `@stackra/scope/node`) and gives the dev user owner there in that tenant's own partition (`seedDevOwner` takes the dev
  scope as a new optional fourth argument); without tenancy the node takes the first level the tree allows, and when the
  boot cannot add it, it warns and names `--platform`. `stackra dev token` defaults to that scope; `--scope` with
  `--scope-id` still names another, and `--platform` (new) mints the platform caller. Separately, a tenant-owned row
  written with no tenant (a platform caller's insert) is refused `tenant_required` (412) by `TenantRequiredSubscriber`
  (new, `@stackra/tenancy/node`), which the generated boot registers for a service that runs `@stackra/tenancy`, instead
  of the ORM's 500. Nothing dev-only runs outside `stackra dev`. Run `stackra gen`, then restart `stackra dev`.
  The generated files of `@stackra/segments`, `@stackra/consent`, `@stackra/loyalty-kit` and `@stackra/panel` are
  regenerated: only the order of the tenant field changes.
- Updated dependencies [e786245]
- Updated dependencies [cb6eb77]
- Updated dependencies [b9a59f8]
  - @stackra/scope@0.36.0
  - @stackra/config@0.36.0
  - @stackra/identity@0.36.0
  - @stackra/clients@0.36.0
  - @stackra/navigation@0.36.0
  - @stackra/settings@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/cache@0.36.0
  - @stackra/csp@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 31613c2: An overload or a slow provider no longer cascades into a whole-service failure. `@stackra/contracts` adds `Bulkhead`
  (bounded concurrency with a bounded first-come queue and wait) and `CircuitBreaker` (closed, open, half open with trial
  calls). The server `createApp` admits every call of `handlers.run` through one `Bulkhead` sized by `app.http`
  (`maxConcurrentCalls` 1024, `maxQueuedCalls` 1024, `maxQueueWaitMs` 5000; `maxConcurrentCalls: 0` turns it off) and
  refuses the excess with the new `AppOverloadedError` (`app_overloaded`, 503, retryable) before its request container
  exists, counting `app.calls.shed` on the bound `Metrics`. The new `handlers.shed` answers a shed or draining call 503
  with its envelope, `Retry-After`, `Cache-Control: no-store` and the CORS headers, and the HTTP adapter gen writes calls
  it, so regenerate after upgrading `@stackra/app` and `@stackra/gen` together. A cron run is never shed: the generated
  cron adapter calls `handlers.run(call, { shed: false })` (the new `ServerRunOptions`), since Encore never retries a
  failed CronJob invocation. An HTTP call reads its body while it holds its place, so `serveGuardedCall` bounds that read
  by the new `app.http` `bodyReadTimeoutMs` (30000; 0 turns it off) and answers a slower body 408 (`request_timeout`)
  before any guard, and the generated adapter passes it. `Bulkhead#enter` takes the caller's `AbortSignal`. `ServerRunOptions.signal` passes the request's signal to it, and the generated HTTP adapter aborts its request when the client closes the connection, so a client that goes away while its call is queued frees the place at once and the call rejects with that reason. The
  integrations managed client aborts each attempt at the Integration's new `timeout` (30
  seconds by default, the body read included) and goes through a circuit breaker per Integration and origin (5 failures in
  a row open it for 30 seconds; `circuitBreaker` tunes it or `false` turns it off) and, with the new `concurrency` option,
  a bulkhead; an answer counts for the circuit only once its body arrived, `circuitBreaker.by: RateLimitScope.Credential`
  keeps one circuit per connection, and a caller that aborts while queued for the bulkhead leaves the queue. A call
  refused without being sent, or whose last attempt timed out, is `ProviderUnavailableError` with `reason`
  `circuit_open`, `bulkhead_full` or `timeout` (STA-1467).
- 470da06: Provider webhooks now reach a generated app (STA-1955). gen bound the inbound webhook route, `InboundWebhooksController` of `#stackra/webhooks`, but wrote no Encore endpoint for it, so a Paymob, Tamara, Resend or Stripe delivery had nowhere to land. A service that receives webhooks now gets two `api.raw` adapters per Integration in `.stackra/encore/<member>/api.ts`: `/webhooks/<module>/<name>` (the platform account) and `/webhooks/<module>/<name>/:connectionId`, any method, answered through `answerCall` behind the request guards and the body cap. There is no `/webhooks/*rest` route per service, which two services of one app would both claim.
  
  `serveGuardedCall` takes a new `credentials: "ignore"` option (and the generated `answerCall` passes it through): the call reads no credential and runs as the anonymous actor, while the `Authorization` header still reaches the handler. Every webhook adapter sets it, because a provider's `Authorization` header is its own signature (Tamara sends a JWT there), which the receiver verifies; before this, such a delivery would have been answered 401 by `CallAuthenticator`. Run `stackra gen` to write the adapters; the generated `http.ts` of every service gains the pass-through.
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

### Patch Changes

- 76c533c: `CallAuthenticator` resolves the `JsonWebKeys` key source only once a bearer token is well formed, so a malformed token
  is refused with 401 (`BearerTokenInvalidError`) even where no key source is bound; it was a 500 from the missing driver
  (STA-2838). `verifyCallToken` now takes any key source with a `find` method.
- 1f9406f: A read addressed by more than one argument (an athlete and a term, an athlete and a filters object) is now one
  generated query a screen reads with `useQuery` (STA-2943, ADR 0260 amendment of 2026-11-30). The route path a
  `remoteQuery` or `queryRef` names stays in its type (`QueryRef<I, O, Path>`), so `useQuery(AthleteAttendanceQuery,
  { athleteId: picked ?? null, filters })` accepts a route `:param` that is not there yet and waits, sending nothing,
  until it is; every argument is in the cache key `[key, input]` and in the call. New types `UseQueryInput` and
  `PathParams`. The server now reads a GET query field that is an object from the JSON text the client sends for it, and
  gen's `openapi.json` declares such a field with `content: application/json` instead of an exploded `schema`.
- 8e0fd54: Close four gaps a Workers service hit at run time (ADR 0542, STA-3397).
  
  `@stackra/gen`: the Workers wiring keeps a `./server` driver that declares `runtimes: ["node", "worker"]`, as it keeps
  such a `./node` one (ADR 0542 decision 5, amendment of 2026-12-07). Without it a service on Workers had no
  `JsonWebKeys` source, so every bearer token failed, and the edge header guard had no signing keys or nonce store.
  
  `@stackra/app`: the `oidc` and `memory` `JsonWebKeys` drivers, the `env`, `secrets` and `memory` `EdgeSigningKeys`
  drivers, the `cache` and `memory` `EdgeNonceStore` drivers and the `service` `ClientSession` driver declare that they
  run on Workers. After every Worker invocation the runtime also flushes the bound `Logger`, so log lines sent through
  the OTLP log reporter leave with the invocation's spans and error reports.
  
  `@stackra/logger`: the channel `Logger` driver has `flush()`, which hands on to a `LogReporter` that buffers (the OTLP
  one) and resolves at once for one that does not. It never rejects.
  
  `@stackra/iam`: the `postgres` `PolicySnapshotStore` declares that it runs on Workers, so a service there reads its
  policy snapshots through Hyperdrive instead of an empty in-memory store that refused every permissioned call.
  
  `@stackra/container`: the `DriverOptions.runtimes` documentation names `./server` beside `./node`.
  
  Every committed `stackra.manifest.json` now carries `runtimes: ["node", "worker"]` for each driver that declares it
  (@stackra/actions, @stackra/app, @stackra/database, @stackra/iam, @stackra/locking, @stackra/outbox,
  @stackra/scheduler, @stackra/scope, @stackra/tenancy, @stackra/workflow). Gen reads a dependency's runtimes from its
  manifest, so before this a generated Workers wiring kept none of the Postgres drivers the pipeline needs and fell back
  to the in-memory ones or left the port unbound.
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
- Updated dependencies [a9ec0c3]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [6b90f5f]
- Updated dependencies [9648943]
- Updated dependencies [d614b4b]
- Updated dependencies [5a6e854]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [1f9406f]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/cache@0.35.0
  - @stackra/clients@0.35.0
  - @stackra/identity@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/scope@0.35.0
  - @stackra/navigation@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/csp@0.35.0
  - @stackra/settings@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- b83a925: `@stackra/app/server` exports `runningEnvironment()`, the one environment reader `createApp` already uses, so a
  service's generated boot can ask it before it seeds in `dev` (V7, loop 1 of 4 Dec). A new public export, so a minor.
  
  `createApp` now closes the container when the `boot` hook rejects (a dev seeder, a refused connection) and aborts its
  shutdown signal, so the pool and disposables are released before the rejection fails the process.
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
- a0f3ad6: The seeded dev user of `stackra dev` now holds a role, so its dev token reaches a service's actions once
  `AccessControl` is bound to IAM instead of answering 403 (STA-2810). `stackra dev` names the user in the dev key set
  (`stackra_dev_user`); `devSignInUser` (`@stackra/app/server`) answers it only where the one
  environment reader answers `dev` and refuse the dev keys anywhere else; `seedDevOwner` (`@stackra/iam`) writes that
  user an owner-at-root policy snapshot (version 1, never replacing a held one); gen's boot of a service that runs
  `@stackra/iam` and `@stackra/app` seeds it once the database is connected.
  
  Compatibility: additive. Deployed services boot as before (no dev keys, so no dev user and no seed); a dev key set
  without `stackra_dev_user` seeds nothing.
- ebc2e42: Typed Encore endpoints accept an edge-signed write (STA-2946). `@stackra/app` adds `signEdgeHeaders`, the header-only
  edge signature for typed routes (the identity headers with the tenant hint, the public host, the request id as the
  nonce, the timestamp, the method and the path; no body hash), and `@stackra/app/contracts` adds
  `EdgeHeaderSignatureInput` and the `EdgeHeader.Host` and `EdgeHeader.HeaderSignature` names. `EdgeHeaderGuard` checks a
  typed call (`serveTypedCall`) by that signature when the Worker sent one, with the same key rotation, age window and
  replay refusal; every other request, raw mode included, is still checked by the body signature only. The edge Worker
  sends it only with `EDGE_SIGN_TYPED_HEADERS=true` (off by default).
- 5c17430: A signed edge request can no longer be replayed against another API instance of the same region. `Cache.add(key,
  value, ttl)` is an atomic set-if-absent that answers whether it stored: one `SET … PX … NX` on Valkey, an upsert that
  replaces only a dead row on Postgres, one check-and-set in memory; the `storage` and `workers` drivers have none and
  reject it, as does the port's default for any other driver. `EdgeNonceStore` gains the `cache` driver, which claims
  each request id with `Cache.add`, so every instance sharing a `valkey` or `postgres` cache refuses a replay; a region
  with more than one API instance sets `app.edge.nonces: cache`. `EdgeSigningKeys` gains the `secrets` driver, which
  reads the signing keys from the bound `SecretStore` on every check (the secret `app.edge.signingKeysSecret` names,
  `STACKRA_EDGE_SIGNING_KEYS` by default). `bootApp` still binds the environment the app started with as that store and
  does not reload it, so a key rotation still needs a restart with either `env` or `secrets`; a reloading store is
  STA-2804. `memory` stays the default for both ports (ADR 0437, STA-2803).
- 83f6a35: `@stackra/app/server` adds `serveTypedCall`, the one path of every generated typed Encore endpoint: it runs the request
  guards over the request Encore received, takes the actor the app's own auth handler verified, keeps the anonymous and
  edge-signed tenant rules of `serveGuardedCall`, runs the call and answers its output as JSON with its `Cache-Control`
  value (`private, no-store` for every authenticated answer, ADR 0325 rule 22; `no-store` otherwise) or a refusal as an
  Encore error code (`ENCORE_ERROR_CODES`) with its envelope. No user token is held for forwarding. It fails closed
  on an API key: an `api_client` actor, or auth data holding a field of `TYPED_KEY_FIELDS` (`call`, `credential`,
  `scopes`, `sandbox`) or of the host's `keyFields`, is refused with the generic 403 (STA-2934).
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
- 8ca387c: Runway's `config` values now reach boot, so the STA-2798 refusal of the memory action stores holds on a real
  deployment and the advice it prints works.
  
  - `@stackra/gen` writes `.stackra/gen/runway-config.ts` (`runwayConfig`) for a service whose runway, or the root's
    `defaults.service.config`, sets a `config` value: each environment's values by config key, the member's over the
    root's field by field. The server, seed and console entries pass it to `bootApp` as `runway`.
  - `@stackra/app`: `bootApp` takes `runway` (environment to config key to values) and applies the running environment's
    as the values layer (ADR 0296). The running environment comes from the one reader, `readEnvironment` of
    `@stackra/config` (STA-2844): `dev` when `STACKRA_ENVIRONMENT` is unset, and a name outside the closed list fails boot
    with `ConfigInvalidError` instead of applying no environment's values. The server `createApp` takes the same `runway`
    option. A runway value for a runtime-only field (one mapped to `STACKRA_ENVIRONMENT`) fails boot.
  
  After upgrading, run `stackra gen` so each service gets `runway-config.ts`. The environment a deployed Encore service
  runs as comes from STA-2844's generated `environment.ts`.
- 6add9b1: **A served call now takes its scope from the verified caller (STA-3274).** Before, no generated endpoint asked the scope resolver chain, so a signed-in tenant user's call ran with no granted path, IAM could not see the caller's own node, and every tenant-scoped call was refused 403. A platform caller with no tenant was not affected.
  
  - **Every served call resolves the scope.** `serveGuardedCall` and `serveTypedCall` (`@stackra/app/server`) run the scope step for a signed-in user, agent or service of an action or a query, for every caller, generated or hand-written, and pass the answer to the call as `scope`, so `CallIsolation` opens the call's session on that scope and IAM checks the permission there. A raw controller takes none.
  - **One shared resolution for every transport.** `resolveCallerScope(container, actor, requested?)` (`@stackra/app/server`) is the one function every server transport asks: the serve functions through `servedCallOptions`, and a transport that is not a plain request (a socket's caller, a realtime subscribe token, an MCP gateway's or an AI run's tool call) directly, with the scope path its client asked for. It refuses the same way everywhere.
  - **Inside the caller's grants, and inside its own scope, checked in code.** `resolveRequestScope` (`@stackra/scope/node`) runs the chain inside `Database.withScope` over the caller's granted scopes, so row security shows every step only nodes the caller is granted; then it checks the answer itself: it must sit inside a grant (so the root, a claim or a header outside every grant is refused even with no database or on a connection that bypasses row security), and inside the scope the caller's credential names (so a tenant's member never acts in another tenant, even with a platform-level grant). `X-Scope-Path` still counts only inside a grant. The grant step answers a grant only where the tree still holds its node at that path.
  - **The chain:** the header; the verified credential's scope (the token's scope path claim, else the actor's verified scope id); a new grant step, `GrantScopeResolverDriver` (the caller's one granted scope, when it holds grants in exactly one); the root, when granted.
  - **Fail closed.** No answer is `scope_unresolved` (403) with its error envelope, never a call with no scope. A caller with grants in several scopes and no scope claim sends `X-Scope-Path`.
  - **A requested scope is served or refused, never moved (behaviour change).** A request whose `X-Scope-Path` (or a socket's requested path) does not resolve to exactly that node, because it sits outside the caller's grants, names no node, or names a node the grants' current paths no longer reach, is now refused `scope_unresolved` (403). Before, the header was dropped and the call ran in the caller's token scope, its one granted scope or the root, so a stale console selection or a revoked grant could write into the wrong branch. Every such refusal is the same, so it reveals nothing about which scopes exist. To upgrade a client: treat a 403 `scope_unresolved` on a request with `X-Scope-Path` as "this scope is no longer yours" (clear the stored selection and ask again), and read the new `Stackra-Scope` answer header (`SCOPE_RESPONSE_HEADER`), which names the scope a successful call ran in. The ruling (ADR 0327, note of 2026-12-05) was applied under the owner's standing order and can be reversed.
  - **CORS lets a console on another origin use it.** `CorsConfig.allowedHeaders` now includes `x-scope-path` (safe: the header is grant-checked and refused otherwise), and the new `CorsConfig.exposedHeaders` (default `["stackra-scope"]`) is sent as `Access-Control-Expose-Headers` on every answer to an allowed origin, so the page can read `Stackra-Scope`. Allowed origins and credentials are unchanged. A host that overrides `allowedHeaders` adds `x-scope-path` itself.
  - **Current tree paths, real nodes.** The caller's grants are settled against the current tree before the chain runs, so a moved node's old path never opens a session or resolves to the node that took it over; and the answer must be the tree's node, its id at its path.
  - **Unchanged:** anonymous visitors and API keys, and services that do not declare both `@stackra/iam` and `@stackra/scope`.
  - **gen** binds `ScopeResolver` to `chain` and `GrantedScopes` to IAM's driver in a service that declares `@stackra/iam` and `@stackra/scope`.
  
  ### Breaking
  
  - **`ChainScopeResolverDriver`'s constructor changed** from the four step drivers to the ports its steps read, `(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig)`; it builds the header, claim, grant and root steps itself (the container resolves a driver only as its port's binding, so a chain of injected step drivers could not be wired). To upgrade a host override (`src/overrides/@stackra/scope/core/drivers/chain-scope-resolver.driver.ts`):
    1. Change its constructor to `constructor(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig)` and call `super(tree, granted, config)`.
    2. Build each extra step from those ports instead of taking it as a parameter, for tenancy `this.tenant = new TenantScopeResolverDriver(tree)`.
    3. Check `steps()`: `super.steps()` now has **four** entries, header, claim, grant, root (it had three). An override that inserts by position from the end (`[...steps.slice(0, -1), this.tenant, ...steps.slice(-1)]`) still places its step before the root; one that reads fixed indexes (`const [header, claim, root] = super.steps()`) now gets the grant step as `root`, so destructure four (`const [header, claim, grant, root]`) or insert from the end.
    4. Decide whether you still need tenancy's step. The claim step now answers the verified actor's own scope id (`actingScopeId`) at any level, so `TenantScopeResolverDriver` gives the same answer later in the chain and is redundant for a user, agent or service with a tenant. Remove the override unless your claim step differs (a host override of `ClaimScopeResolverDriver`), and keep it only for that case.
    5. Run `stackra gen`, so the member's wiring and manifest take the new constructor.
  - **`GuardedCallOptions` and `TypedCallOptions` require `container`** (the call's request container, `Pick<Container, "get" | "has">`), and `execute` now receives `ServedCallOptions` (`KeyCallOptions` with every field optional, plus `scope`) as its last argument (`TypedCallOptions.execute(actor, call)`). Generated code is rewritten by `stackra gen`; a hand-written caller passes its container and spreads the served options into the pipeline call: `execute: (input, actor, request, call) => pipeline.execute(X, input, { actor, ...requestCallOptions(request), ...call })`.
  - `@stackra/app` now depends on `@stackra/scope` and `@stackra/database` at run time (both already came with `@stackra/identity`).
- d24706c: The server `createApp` bounds its shutdown drain. `drain()` waits for calls in flight for at most
  `HttpConfig.drainTimeoutSeconds` (`app.http`, 1 to 600, 20 by default); at that deadline it reports one
  `DrainTimeoutError` (the count still running and the deadline) through the `ErrorReporter` and resolves, so `close()`
  and SIGTERM still run the shutdown hooks (the outbox flush among them) before the platform's SIGKILL. Before, one hung
  call kept the process alive until it was killed. `DrainTimeoutError` is exported from `@stackra/app/server`.
  
  A long-lived response such as a server-sent events stream counts as a call in flight, so it is cut when the drain
  deadline passes.
- fd33bf4: Every error a generated HTTP endpoint meets is answered with the ADR 0140 envelope, and an unexpected one reaches the
  `ErrorReporter` (STA-2048). Before, a non-refusal error (a missing driver, a crash in a handler, a refused run while
  draining) escaped the adapter, so Encore wrote its own 500 with no category, no retry flag and no correlation id, put
  the error's message in `internal_message`, and the crash reached only the trace span, never Sentry.
  
  - `@stackra/app/server` adds `answerRefusal` (a refusal's kind status from `Enum.meta(ErrorKind, kind).httpStatus`,
    its envelope, `rateLimitHeaders` on a 429, `Retry-After: 1` on a running idempotency key), `answerFailure` (a
    refusal as above; anything else reported once and answered `500 { code: "internal", category: "internal",
  retryable: false, correlationId }`) and `correlationIdOf` (the edge's request id, the `traceparent` trace id, the
    runtime's trace id, else a fresh `req_` id). `ServerApp` carries `reporter`. `serveGuardedCall` puts the
    correlation id on a refused call's envelope and answers a guard's rate limit as 429 itself.
  - `@stackra/errors`: `ErrorReporter#report(error, context?)` takes an optional `ErrorReportContext`
    (`{ correlationId }`); the Sentry driver sends it as the `correlation_id` tag, the memory driver keeps it in
    `contexts`.
  - `@stackra/gen`: the generated `answerHttp` answers every error through `answerFailure` with `app.reporter` and one
    correlation id per request (over Encore's trace id), and hands that id to `serveGuardedCall`. A service no longer
    needs to declare `@stackra/errors` for its 429 answer. Run `stackra gen` to regenerate `stackra-encore/*/http.ts`.
  
  Behaviour change: an error answer no longer carries `message` or `internal_message`, and a `ServerApp` now needs a
  `reporter` (`ErrorReporter`).

### Patch Changes

- 422f765: Documentation only: the file headers of `providePlatformEnvironment` and `runningEnvironment` list the new refusal of `readEnvironment` (a declared `dev` or `test` on a platform that is no developer machine).
- bea5ceb: A new integration test proves on real Postgres that a service booted through `createApp` from gen's wiring alone
  (nothing bound by hand) persists a tenant-owned create, shows it to its own tenant, hides it from another and refuses a
  call with no tenant. Test-only: `@stackra/gen`, `@stackra/model` and the packages the generated files import join the
  dev dependencies; the published package is unchanged.
- 512397e: A Stackra service under `encore run` no longer crashes on a request with a body. The generated HTTP adapter turned
  Encore's raw request into a web stream with `Readable.toWeb`, whose end-of-stream cleanup calls
  `req.req.removeListener`; Encore keeps its native request, which is no emitter, in `req`, so every POST, PUT or
  PATCH threw "stream.req.removeListener is not a function". `@stackra/app/server` now exports `nodeBodyStream`, which
  reads the body through plain listeners with backpressure (the cap stays `HttpConfig.maxBodyBytes`), and the adapter
  uses it (STA-2794).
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
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- 13ce6ae: `serveTypedCall` answers the generic 401 when a call presented a credential that verified nobody, as the raw mode
  does, instead of running it as a new anonymous visitor on an `auth: false` endpoint: an `Authorization` or
  `Stackra-On-Behalf-Of` header that Encore dropped because the app's auth handler rejected it as `Unauthenticated` (or
  returned no auth data), or auth data the host maps to no actor or to an anonymous one (STA-2947).
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [5c17430]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [95a5714]
- Updated dependencies [8a465a8]
- Updated dependencies [2677a78]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [c08a069]
- Updated dependencies [6add9b1]
- Updated dependencies [fd33bf4]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/cache@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/identity@0.34.0
  - @stackra/csp@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/clients@0.34.0
  - @stackra/container@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/navigation@0.34.0
  - @stackra/scope@0.34.0
  - @stackra/settings@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/settings@0.33.1
  - @stackra/identity@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/clients@0.33.1
  - @stackra/navigation@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/i18n@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/csp@0.33.1

## 0.33.0

### Minor Changes

- 54aa1e7: An action may declare `stream: true`: its `handle` answers a `ReadableStream` of JSON chunks, sent to the one caller as server-sent events (`data:` per chunk, `data: [DONE]` at the end, a `: ping` after 15 s quiet, `no-store`, no compression, no proxy buffering). The call's transaction commits when `handle` returns the stream, so the stream's writes run in `ctx.detach()` steps. The caller's forwardable token is held until the stream ends or the caller goes away, never longer. A stream action takes no `job`, `offline` or `tool`, and only `Idempotency.Never` (`stream_not_replayable`); the call descriptor carries `stream: true`.

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [628b60d]
- Updated dependencies [ad4e5bf]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/actions@0.33.0
  - @stackra/i18n@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/settings@0.33.0
  - @stackra/clients@0.33.0
  - @stackra/identity@0.33.0
  - @stackra/navigation@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/csp@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Minor Changes

- 33f61e5: Every app shows dates in the tenant's calendar with no wiring of its own: `Contexts`' `i18n` context reads the
  tenant's `DisplaySettings.calendar` (`@stackra/settings`) through the container's `SettingsReader` and passes it to
  `I18nProvider`, so `useDateTime` writes Hijri dates for a tenant on the Umm al-Qura calendar. Gregorian until the read
  answers, and where no reader is bound.

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/clients@0.32.0
  - @stackra/navigation@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/i18n@0.32.0
  - @stackra/csp@0.32.0
  - @stackra/identity@0.32.0
  - @stackra/settings@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
- Updated dependencies [0f05f60]
  - @stackra/actions@0.31.0
  - @stackra/i18n@0.31.0
  - @stackra/clients@0.31.0
  - @stackra/identity@0.31.0
  - @stackra/navigation@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0
  - @stackra/csp@0.31.0

## 0.30.0

### Minor Changes

- 4ce80a2: An anonymous call acts in the tenant the edge Worker signed (`EdgeHeader.Scope`, ADR 0437): `EdgeHeaderGuard` records
  the scope once the signature and the request id verify, and `serveGuardedCall` gives it to the anonymous actor as its
  `scopeId`, its visitor id kept. A credential's tenant wins; a token or an API key whose tenant differs from the signed
  one is refused with the generic 403; no signed scope means no tenant. A signed scope that is not an `scp_` public id
  is refused (fail closed). `@stackra/contracts` adds `isPublicId(value, prefix)`, a type guard for a string in public id
  form.
- 04d04e4: API keys reach the action pipeline: `CallAuthenticator` verifies a bearer that is an API key with identity's
  `ApiKeyVerifierService` and answers its principal as an `api_client` actor with the key's call options
  (`KeyCallOptions`: credential, origin, sandbox for a test key); a forwarded user token beside a key is refused.
  `serveGuardedCall` reads `Origin` for it and hands the options to `execute`, and gen's adapters pass them to
  `ActionPipeline#execute`. Run `stackra gen` after upgrading.
- 7d60f82: `EdgeHeaderGuard` is bound in every generated service and checks edge traffic only. A request that carries any edge
  header must verify (fail closed); a request with none is not edge traffic and goes on to authentication or its
  endpoint's own signature check, so service calls, cross-app deliveries and webhooks keep working. `publicPaths` is
  removed from the guard. New `EdgeConfig` (`app.edge`) chooses the drivers: `keys` is `memory` or `env`, which reads the
  `STACKRA_EDGE_SIGNING_KEYS` secret (newest first, comma-separated); `nonces` is `memory`, so a replay is refused per
  instance until a shared nonce store ships.
- 0765ecc: Runway publishes a pull request's preview (STA-1907, ADR 0289 decision 7).
  
  - `publishProduct({ environment: "preview", pullRequest: n })` uploads the console bundle and writes
    `host:<product>-pr-<n>.dev.example` and `release:<product>:console:pr-<n>`, both expiring after 7 days, with no canary; the
    answer carries `host`. A host row another product holds is refused before any upload. `pullRequestPreviewHost(product, n)` and `PULL_REQUEST_PREVIEW_SETTINGS` are exported.
  - `EdgeKvWriter.put(key, value, ttlSeconds?)` takes an optional expiry; `WranglerEdgeKvDriver` passes it as `--ttl`.
  - `EdgeKvWriter.read(key)` answers the row or `null`; every driver implements it (wrangler's `kv key get --text`,
    where the API's 404 is `null`).
  - The product command takes `--pr <n>` (or `STACKRA_PULL_REQUEST`) with `--env preview` (digits only), and prints the host.
- cd2496b: An anonymous caller keeps one visitor id across requests. `serveGuardedCall` resolves the visitor from a signed token
  (the `stackra-visitor` header, else the httpOnly `stackra_visitor` cookie) through `VisitorIdentityService`, and an
  answer to a new visitor, or one signed with the previous key, carries the token back. The token is an HMAC-SHA-256
  over the `anon_` id with the `STACKRA_VISITOR_SIGNING_KEY` secret (`STACKRA_VISITOR_SIGNING_KEY_PREVIOUS` is accepted
  for rotation). Until the secret is set, every anonymous call is a new visitor, as before. Gen's adapter fills the
  new `visitor` seam.

### Patch Changes

- 0394e56: `serveGuardedCall` answers `idempotency_key_in_progress` with its 409 envelope and `Retry-After: 1`.
- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [38808c2]
- Updated dependencies [336eacc]
- Updated dependencies [751dd95]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d5a7d0a]
  - @stackra/actions@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/identity@0.30.0
  - @stackra/container@0.30.0
  - @stackra/clients@0.30.0
  - @stackra/navigation@0.30.0
  - @stackra/config@0.30.0
  - @stackra/i18n@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/csp@0.30.0

## 0.29.0

### Minor Changes

- 3361957: An action whose actors are exactly `[ActorKind.Anonymous]` may declare `credentials: "ignore"`, for a public page whose visitors may also be signed in elsewhere. The pipeline then runs a signed-in caller's call as a fresh anonymous actor and drops what the credential gave, and `serveGuardedCall` never verifies or holds that credential, so no user token is forwarded. Without the option such an action still refuses a signed-in caller. `Action({...})` throws, and gen refuses `credentials_ignore_not_anonymous`, when the actors are anything else. Limit: a host's optional `BearerTokenGuard` runs before the adapter, so it can still refuse an expired or invalid token on such an action; a host that serves these actions should let them pass that guard.

### Patch Changes

- Updated dependencies [b4b6422]
- Updated dependencies [0e8f570]
  - @stackra/container@0.29.0
  - @stackra/clients@0.29.0
  - @stackra/identity@0.29.0
  - @stackra/navigation@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/i18n@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/csp@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/clients@0.28.0
  - @stackra/identity@0.28.0
  - @stackra/navigation@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/i18n@0.28.0
  - @stackra/validation@0.28.0
  - @stackra/csp@0.28.0

## 0.27.0

### Patch Changes

- @stackra/identity@0.27.0
  - @stackra/clients@0.27.0
  - @stackra/navigation@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/i18n@0.27.0
  - @stackra/validation@0.27.0
  - @stackra/csp@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [9b02a7c]
  - @stackra/identity@0.26.0
  - @stackra/clients@0.26.0
  - @stackra/navigation@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/i18n@0.26.0
  - @stackra/validation@0.26.0
  - @stackra/csp@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [fd0e4a9]
  - @stackra/identity@0.25.0
  - @stackra/clients@0.25.0
  - @stackra/navigation@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/i18n@0.25.0
  - @stackra/validation@0.25.0
  - @stackra/csp@0.25.0

## 0.24.0

### Patch Changes

- @stackra/clients@0.24.0
  - @stackra/identity@0.24.0
  - @stackra/navigation@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/i18n@0.24.0
  - @stackra/validation@0.24.0
  - @stackra/csp@0.24.0

## 0.23.0

### Minor Changes

- c26fb86: Every generated HTTP adapter is an Encore raw endpoint that runs the request guards (STA-2577, ADR 0237 note of
  2026-11-08). `@stackra/app/server` adds `serveGuardedCall` and `HttpConfig` (`app.http`, `maxBodyBytes`, 1 MiB by
  default): the body is read once under the cap (413), every `RequestGuard` runs over the exact bytes (so the edge
  signature covers the body), `CallAuthenticator` verifies an `Authorization` header (a bad one is refused, never
  anonymous), then the input is parsed and the action pipeline runs; guard and authentication failures are one generic
  401 or 403. `@stackra/gen` now writes `api.raw()` endpoints (auth: false to Encore) for actions, queries and
  controllers through `answerCall` in `http.ts`, binds `app.http` in the wiring, and no longer writes `auth.ts` or the
  `Gateway`.
  
  GET and DELETE query strings are typed by the call's registered input schema (`coerceQueryInput`): finite numbers,
  `"true"` and `"false"`, and arrays element-wise; enums and strings stay as sent, and a value that does not fit stays a
  string so validation refuses it. A void output answers 200 `null`.
  
  New reachable surface: the typed `api()` skipped every entry whose input or output was not a schema class of the
  member, so those had no HTTP route. They now get one, behind the same guards, authentication and permission checks:
  generated search and report queries, replica queries (`ReplicaPage` output) and any other action or query whose
  schemas come from a package. The gen fixtures show it only for the billing unit fixture (`BILLING_IR`), and no golden
  gains an endpoint. A hand-written `Controller` is now served too (every method, behind the guards), reachable with no
  `Authorization` header; a present but invalid or expired one is 401 and never falls back to anonymous.
- a42a80c: A service now proves who it is when it calls another service, and who it acts for.
  
  - An outgoing service call sends the service's own token (`Authorization: Bearer`). `ServiceTokens` in
    `@stackra/identity` answers it, with a memory driver for tests; the token is issued for the receiving product's
    project, set per module in `clients.audiences`.
  - When the call acts for a user, it also sends that user's own token in `Stackra-On-Behalf-Of`. `serveGuardedCall` in
    `@stackra/app/server` keeps that token for the one request and empties it when the request ends. It is never put on
    the actor, the call context, a log, an error or an event.
  - A user's token travels one hop. A service called for a user forwards it again only into an action that declares
    `onBehalfOf: { secondHop: true }`; otherwise its own calls carry the service token alone.
  - `ServiceClientSessionDriver` (`service`) is the `ClientSession` a service binds for its generated clients, and
    `ClientSession.headers` now receives the call it is about to send.
  - Generated endpoints name their action to `serveGuardedCall`, which reads its second-hop option. A hand-written
    controller forwards only a user's own token, never a forwarded one.

### Patch Changes

- 6edeee4: Peers no longer fork a product's install. pnpm gives a package one variant per set of resolved peers, so an optional
  peer one member installs and another does not split every dependent in two: a product with connectors (react-dom for
  their tests) and a pglite service resolved two copies of @stackra/integrations, whose classes then failed each other's
  checks. `@stackra/database`'s test-only packages (PGlite and its extensions, Faker, Testcontainers) are no longer peers:
  its testing entry loads them from the member running the tests, as their devDependencies. `react-dom` is a required peer
  of `@stackra/ui`, `@stackra/app` and `@stackra/notifications`. `stackra validate` refuses a test-only package as a
  library's peer and an optional `react-dom` (`forking-peers`).
- Updated dependencies [c8998d9]
- Updated dependencies [a42a80c]
- Updated dependencies [f790fa1]
  - @stackra/identity@0.23.0
  - @stackra/clients@0.23.0
  - @stackra/navigation@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/i18n@0.23.0
  - @stackra/validation@0.23.0
  - @stackra/csp@0.23.0

## 0.22.0

### Patch Changes

- 940e198: Calls from branch users now work, directly and through a service or an agent. A user's token is often issued for a
  branch, so the user's `scopeId` is the branch's id, not the tenant's. `CallIsolationDriver` used to compare those ids
  as they were, so a branch user was refused in its own tenant, and so was a service or an agent of the tenant acting
  for that user. It now reads every scope a user, an agent or a service claims through the scope tree and compares
  tenants: a branch counts as the tenant above it, and the call runs with that tenant set, never the branch id. A user
  from another tenant's branch is still refused, and so is a claimed scope the tree does not show or one above every
  tenant (`tenant_scope_mismatch`). A tree read that fails fails the call; it never lets the call through.
  
  `CallAuthenticator` no longer compares the service's and the user's scope ids itself, since it cannot see the tree;
  `CallIsolationDriver` now owns that rule.
- Updated dependencies [2dd98e6]
- Updated dependencies [1d5d185]
  - @stackra/csp@0.22.0
  - @stackra/identity@0.22.0
  - @stackra/navigation@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/i18n@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Minor Changes

- ae9cb23: One generated Encore auth handler for user and service calls (ADR 0209, amendment of 2026-11-07, point 5).
  `@stackra/app/server` adds `CallAuthenticator`: it reads `Authorization: Bearer`, verifies the token with
  `verifyBearerToken` under `BearerConfig` and the bound `JsonWebKeys`, and maps it to its actor with
  `@stackra/identity`'s `actorOf`, answering `{ userID, actor }` (`CallAuthData`). Every failure is one
  `BearerTokenInvalidError`, with no detail and never the token; a `Stackra-On-Behalf-Of` header is refused until the
  forwarded user token is verified. For a service with endpoints, `@stackra/gen` now writes
  `.stackra/encore/<member>/auth.ts`: the app's one `authHandler` over those two headers, which runs `CallAuthenticator`
  and answers `APIError.unauthenticated` on its refusal, and the app's one `Gateway`.
- f184d12: A service can now call for a user (ADR 0209, amendment of 2026-11-07). The calling service sends its own token as
  `Authorization: Bearer` and the user's own access token in `Stackra-On-Behalf-Of`. `CallAuthenticator` verifies both
  with the same issuer, audience and leeway, and the call becomes the service acting for that user:
  `{ kind: "service", id: "svc_…", scopeId?, onBehalfOf: <the user> }`. The forwarded token itself is never kept; only
  the user it names travels. A forward is refused when it sits beside a user token or no token, when it has expired or
  names another audience, when it is a service's token, or when the service is bound to a tenant other than the user's.
  
  The call then runs in the user's tenant: `actingScopeId` gives a service with no tenant of its own the tenant of the
  user it calls for, as it already did for an agent. `CallIsolationDriver` treats a service like an agent: it refuses
  one whose own tenant differs from its user's, and one with a tenant whose scope sits above every tenant or is not in
  the scope tree (`tenant_scope_mismatch`). A service with no tenant and no user stays a platform call, as before.

### Patch Changes

- Updated dependencies [e871d59]
- Updated dependencies [a785356]
- Updated dependencies [1073d9c]
- Updated dependencies [f184d12]
  - @stackra/csp@0.21.0
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/identity@0.21.0
  - @stackra/navigation@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/i18n@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [cc87438]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/identity@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/navigation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/i18n@0.20.0
  - @stackra/csp@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- cb26737: Secrets now come from SOPS files keyed by Google Cloud KMS, not Infisical (ADR 0525). `@stackra/config` no longer
  ships the Infisical secret store: `InfisicalSecretStoreDriver`, `InfisicalConfig`, `InfisicalConfig$` and
  `InfisicalOptions` are removed, with the `infisical` candidate of the `SecretStore` port and the
  `INFISICAL_CLIENT_ID` and `INFISICAL_CLIENT_SECRET` env rows. The `SecretStore` candidates are now `memory` and
  `aws_secrets_manager`; a deployed runtime still reads the platform's own store through `envSecrets`. Re-run
  `stackra gen` after upgrading so a committed `stackra.manifest.json` drops the `infisical` candidate. The other
  packages only update comments and docs that named Infisical as the runtime store.

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [581af77]
- Updated dependencies [3a894fa]
- Updated dependencies [0da5f7a]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
  - @stackra/contracts@0.19.0
  - @stackra/identity@0.19.0
  - @stackra/config@0.19.0
  - @stackra/csp@0.19.0
  - @stackra/navigation@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/i18n@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/identity@0.18.1
  - @stackra/navigation@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/i18n@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/csp@0.18.1

## 0.18.0

### Patch Changes

- @stackra/identity@0.18.0
  - @stackra/navigation@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/i18n@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/csp@0.18.0

## 0.17.2

### Patch Changes

- @stackra/identity@0.17.2
  - @stackra/navigation@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/i18n@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/csp@0.17.2

## 0.17.1

### Patch Changes

- @stackra/identity@0.17.1
  - @stackra/navigation@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/i18n@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/csp@0.17.1

## 0.17.0

### Patch Changes

- @stackra/navigation@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/i18n@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/csp@0.17.0
  - @stackra/identity@0.17.0

## 0.16.0

### Patch Changes

- 64cfc1d: `bootApp` binds the environment as the `SecretStore` port unless the caller overrides it, so a driver that reads a secret
  by name (the cross-app event signer, STA-1910) resolves in a generated service.
- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/navigation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/i18n@0.16.0
  - @stackra/csp@0.16.0
  - @stackra/identity@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/identity@0.15.0
  - @stackra/navigation@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/i18n@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/csp@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [cc150d2]
  - @stackra/navigation@0.14.4
  - @stackra/identity@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/i18n@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/csp@0.14.4

## 0.14.3

### Patch Changes

- @stackra/navigation@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/i18n@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/csp@0.14.3
  - @stackra/identity@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/navigation@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/i18n@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/identity@0.14.2
  - @stackra/csp@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/navigation@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/i18n@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/csp@0.14.1
  - @stackra/identity@0.14.1

## 0.14.0

### Patch Changes

- @stackra/navigation@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/i18n@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/csp@0.14.0
  - @stackra/identity@0.14.0

## 0.13.0

### Patch Changes

- @stackra/navigation@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/i18n@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/csp@0.13.0
  - @stackra/identity@0.13.0

## 0.12.0

### Patch Changes

- @stackra/navigation@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/i18n@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/csp@0.12.0
  - @stackra/identity@0.12.0

## 0.11.1

### Patch Changes

- @stackra/navigation@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/i18n@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/csp@0.11.1
  - @stackra/identity@0.11.1

## 0.11.0

### Patch Changes

- @stackra/navigation@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/i18n@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/csp@0.11.0
  - @stackra/identity@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/navigation@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/i18n@0.10.0
  - @stackra/csp@0.10.0
  - @stackra/identity@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [378f6a6]
- Updated dependencies [e80a99b]
- Updated dependencies [681d01a]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/identity@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/navigation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/i18n@0.9.0
  - @stackra/csp@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/identity@0.8.0
  - @stackra/navigation@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/i18n@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/csp@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/identity@0.7.1
  - @stackra/navigation@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/i18n@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/csp@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [1f5bf76]
- Updated dependencies [1f5bf76]
  - @stackra/identity@0.7.0
  - @stackra/navigation@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/i18n@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/csp@0.7.0

## 0.6.1

### Patch Changes

- @stackra/navigation@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/i18n@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/csp@0.6.1
  - @stackra/identity@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [99750d4]
  - @stackra/navigation@0.6.0
  - @stackra/identity@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/i18n@0.6.0
  - @stackra/validation@0.6.0
  - @stackra/csp@0.6.0

## 0.5.1

### Patch Changes

- @stackra/identity@0.5.1
  - @stackra/navigation@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/i18n@0.5.1
  - @stackra/validation@0.5.1
  - @stackra/csp@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [d7f72d3]
  - @stackra/i18n@0.5.0
  - @stackra/navigation@0.5.0
  - @stackra/identity@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/csp@0.5.0

## 0.4.0

### Patch Changes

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
  - @stackra/identity@0.4.0
  - @stackra/navigation@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/i18n@0.4.0
  - @stackra/csp@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- d5b5411: The `react-router` peer is `^7.18.4` instead of the exact `7.18.4`, so a consumer can take react-router's later 7.x
  security fixes without an override (STA-1736).
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [4a6abd7]
- Updated dependencies [895a526]
- Updated dependencies [ccc0b0f]
- Updated dependencies [d5b5411]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/csp@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/i18n@0.3.0
  - @stackra/identity@0.3.0
  - @stackra/navigation@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Minor Changes

- 20eea53: Verify ZITADEL access tokens by JWKS (ADR 0206 decision 8): `BearerTokenGuard` (`./server`, order -50) accepts an
  `Authorization: Bearer` JWT only when `verifyBearerToken` (`.`, Web Crypto, RS256 and ES256, never `none` or HS*)
  checks its signature against the issuer's key set and its `iss`, `aud`, `exp` and `nbf` under `BearerConfig`
  (`app.bearer`, from `STACKRA_BEARER_ISSUER` and `STACKRA_BEARER_AUDIENCE`), refuses with `BearerTokenInvalidError`, and
  puts the claims on the request's `VerifiedToken`. The `JsonWebKeys` port (`./contracts`) ships `oidc` (discovery, cached
  key set, refetch on an unknown kid, `jwksKeySource` in `.`) and `memory` drivers. The new `workers/edge` Worker shares
  the verifier and signs the edge headers `EdgeHeaderGuard` checks.
- 9085c41: OTLP for all three signals (ADR 0184 decision 1, STA-1572). `@stackra/contracts`: `Tracer` gains
  `continueTrace(carrier, work)` and `traceparent()` (implementers of `Tracer` must add both; `NoopTracerDriver` runs the
  work and names no parent), the `TraceCarrier` type, and a new `Metrics` port (counter, histogram, gauge) with
  `NoopMetricsDriver`. `@stackra/logger`: `OtlpTracerDriver` (spans to `/v1/traces`, nesting through
  `AsyncLocalStorage`, W3C trace continuation, the edge request id on every span, `traceSampleRatio` sampling) and
  `OtlpMetricsDriver` (cumulative sums, gauges and explicit-bucket histograms to `/v1/metrics` every
  `metricIntervalMs`), `parseTraceparent` and `formatTraceparent`; `OtlpConfig` adds `traceSampleRatio` and
  `metricIntervalMs`; the log reporter shares the batching sender, counts what it drops (`dropped`) and flushes on
  shutdown. `@stackra/transport`: the `traceContext(tracer)` middleware and `TRANSPORT_HEADERS.traceparent`.
  `@stackra/app`: the server `createApp` continues each request's trace (its `traceparent` and `x-figentra-request-id`,
  taken once the guards pass) when a `Tracer` is bound.

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [a167045]
- Updated dependencies [48be198]
- Updated dependencies [7487ba8]
- Updated dependencies [d37c08f]
- Updated dependencies [f7ae148]
- Updated dependencies [5fa1a15]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/identity@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/navigation@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/i18n@0.2.0
  - @stackra/validation@0.2.0
  - @stackra/csp@0.2.0

## 0.1.0

### Minor Changes

- 854d7a9: Add `apiCacheControl` to `@stackra/app/server` (ADR 0325 rule 22): an API answer to a signed-in request (an
  `Authorization` header or any cookie) or an answer that sets a cookie is `private, no-store`, over the handler's own
  header. The generated HTTP adapter (`answerHttp`) applies it to every answer (STA-1448).
- 28aa224: The server `createApp` no longer passes `url` (the process's `DATABASE_URL`) to the generated boot:
  `ServerAppOptions["boot"]` takes `{ signal }` only, since the boot connects with its service's Encore database url
  (STA-1401). The migrate and seed CLIs keep reading `DATABASE_DIRECT_URL`, else `DATABASE_URL`, through
  `directDatabaseUrl()` of `@stackra/database/node`.
- c547718: Rename the `./electron` entry to `./desktop` (ADR 0345 decision 9; `createApp`, `BRIDGE_CHANNEL` and `DesktopApp` keep
  their names), and add the health probe to `./server`: `ServerAppOptions.health` takes `HealthIndicator`s, and
  `ServerApp.probe(method, path)` answers `GET /healthz` (200 until a drain) and `GET /readyz` (every indicator, each
  with a timeout; 200 when none is down, 503 otherwise; a status per name, no detail).
- 1821909: Add the signed edge-header guard (ADR 0437 decision 4): `EdgeHeaderGuard`, the first `RequestGuard`, accepts
  the Worker's identity headers only with an HMAC under one of the active signing keys (two during a rotation), a
  timestamp inside the 60-second window and an unseen request id, and refuses with `EdgeSignatureInvalidError`.
  `signEdgeRequest` (`.`) fixes the signed bytes for the Worker and the API; the `EdgeSigningKeys` and
  `EdgeNonceStore` ports (`./contracts`) ship with `memory` drivers.
- 99321e1: Add the origin and CSRF guards and the CORS configuration for the BFF cookie session (gap analysis P0, STA-1374):
  `OriginGuard` (order -90) lets a state-changing request through only from the API's own origin or
  `CorsConfig.allowedOrigins`, refusing a cookie with no origin (`OriginNotAllowedError`, 403); `CsrfGuard` (order -80)
  needs `CsrfConfig.headerName` on a cookie-authenticated state change, and the token cookie's value in double-submit
  mode (`CsrfTokenInvalidError`, 403); `corsHeaders` answers preflights and responses from `CorsConfig` (origins,
  methods, headers, credentials, max-age). Every value is a setting (`app.cors`, `app.csrf`). New dependencies:
  `@stackra/validation`, `zod`.
- 2787c1e: Add `@stackra/app`, the app runtime of the programming model v3.1: `createApp` for each runtime target, returning that
  target's object (ADR 0295 decision 8). `./server` gives `ServerApp` (`key`, `ready()`, `drain()`, `close()`,
  `handlers`, with signal handling and exit codes) and the `Controller` kind for raw HTTP; `./worker` gives `WorkerApp`
  (`fetch`, the crash page on any throw) and `WorkerRequest<E>`; `./browser` gives `BrowserApp` (`hydrate({ nonce })`,
  `mount(root)`, `router`) and `hydrateRoute` for one prerendered page; `./native` gives `NativeApp` (`Root`, booting
  behind the splash); `./electron` gives `DesktopApp` (`start()`, `windows`) with the hardening baseline and the bridge
  channel. `.` holds the shared `bootApp` and the `AppWiring` token; `./react` holds `Contexts`, mounted in graph order,
  and `registerContext`.
- d72a734: `/readyz` now runs every `HealthIndicator` the container binds as well as the `health` given to `createApp`, so the package health drivers fail readiness, by name, when a critical dependency does not answer (STA-1379).
- 1a7597c: Add the `RequestGuard` extension point to `./server` and `ServerApp.handlers.guard(request, container)`, which runs
  every contributed guard lowest `order` first and stops at the first refusal. Add `session` and `identity` to
  `@stackra/navigation`'s `RouteServices` (`RouteSession`): the Worker loads the session into each request container,
  the browser and native targets at boot, so a layout can gate on `ctx.session` (ADR 0457).
- c526bed: A service's generated server entry now hands `createApp` its `#stackra/boot`
  (`createApp(Root, { wiring, boot })`), and the server `createApp` awaits it once the container is ready with
  `DATABASE_URL` and a shutdown signal that `close()` aborts after the drain, so the bus, inbox and relay connect at
  service start and stop on shutdown. The generated `boot` connects nothing when the signal has already aborted, and
  disconnects the bus and inbox at once when it aborts mid-boot.

### Patch Changes

- ae3d280: Add the `@stackra/config/contracts` entry and move the `SecretStore` port into it (one symbol, one entry): import it from
  `@stackra/config/contracts`; `@stackra/config` no longer exports it. Dependants import from the new entry.
- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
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
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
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
- Updated dependencies [2787c1e]
- Updated dependencies [ffce16f]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [e1dde33]
- Updated dependencies [6d04650]
- Updated dependencies [2787c1e]
- Updated dependencies [d9d5187]
- Updated dependencies [fd1a986]
- Updated dependencies [8377336]
- Updated dependencies [1c230bd]
- Updated dependencies [51d83d1]
- Updated dependencies [2787c1e]
- Updated dependencies [0006947]
- Updated dependencies [0f96a66]
- Updated dependencies [e3be0c3]
- Updated dependencies [391f64d]
- Updated dependencies [2bf1a5d]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [eb2628a]
- Updated dependencies [396e384]
- Updated dependencies [2787c1e]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [90957bd]
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [fd13f0e]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [69e90f1]
- Updated dependencies [69e90f1]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [c7e6988]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/csp@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/i18n@0.1.0
  - @stackra/identity@0.1.0
  - @stackra/navigation@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
