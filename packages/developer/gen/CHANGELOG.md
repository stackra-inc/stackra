# @stackra/gen

## 0.37.1

### Patch Changes

- @stackra/money@0.37.1
  - @stackra/seo@0.37.1
  - @stackra/tokens@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/support@0.37.1

## 0.37.0

### Minor Changes

- 7974a56: Every Fumadocs site gen writes now ships complete SEO and share metadata by default, built from `@stackra/seo` (STA-3788). Each page's head carries its title, description, canonical link on the site's origin, hreflang alternates when it is translated, Open Graph (locale and alternates, a 1200×630 share card with size and alt text), the X large-image card, `theme-color` for light and dark, and JSON-LD (`Organization`, `WebSite` with a `SearchAction` and `WebPage` on a home page, `TechArticle` and `BreadcrumbList` elsewhere). The build writes `sitemap.xml` with lastmod, `robots.txt`, `site.webmanifest`, `favicon.ico` and PNG icons from the brand mark, and draws a share card per page at build time in the stackra theme with its own fonts (right to left for Arabic, a fallback card when one cannot be drawn). The generated build fails when a page lacks its canonical link, description or og:image. New config fields: `url` (else the runway production domain), `organization` and `themeColor`, in `DocsConfig` and docs.yaml.
- c592ae4: A generated Fumadocs docs site now draws its cards and callouts with the Stackra design system instead of Fumadocs' own (STA-3788). `Card` (Mintlify's and Fumadocs') is a `@stackra/ui` `Card`: the icon (a Lucide name) in a soft tile, the title a level-3 heading and, with `href`, a link stretched over the whole card with the card's hover fill and focus ring. `CardGroup` and `Cards` are a `Grid` that fits up to `cols` columns and one on a phone. `Note`, `Info`, `Tip`, `Check`, `Warning`, the new `Danger` and Fumadocs' `Callout` are an `Alert` of the matching tone. Gen writes `app/icons.ts`, a registry of only the Lucide icons the pages name, and `app/app.css` imports the Stackra theme and HeroUI's card and alert rules under a cascade layer that leaves Fumadocs' own look untouched. A docs member on the Fumadocs renderer now needs `@stackra/ui`, `@stackra/icons`, `@stackra/tokens`, `@heroui/react`, `@heroui/styles`, `react-aria-components` and the peers `@stackra/ui/react` loads (`@internationalized/date`, `lucide-react`, `motion`, `react-aria`, `react-hook-form`, `recharts`) in its dependencies; `apps/docs` declares them. Page authors change nothing.
- de37cec: `stackra gen` now wires notifications end to end (STA-3602). For each notification whose `recipients` parameter is an
  event, it writes `<Name>NotificationListener` to `#stackra/notifications` (`.stackra/gen/notifications.ts`), binds it in
  the wiring with the `Notifier` port and the notification, and subscribes it to that event in `#stackra/registrations`;
  a trigger from another service gets its client event and Encore subscription like any listener. When a notification has
  a sibling `.mail.tsx` body, the registrations also call `registerNotificationMails` with the bodies and `#stackra/i18n`'s
  `catalogues`. An app no longer writes the listener or the mail registration by hand; a hand-written listener, action,
  job or service that already injects a notification is kept and gen writes none for it, so nothing is sent twice. A notification sent by hand
  (its `recipients` parameter is not an event) gets no listener. The notifications README now shows the generated call.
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
- 3b38a38: gen writes the product's API gateway Worker (STA-3827): `emitGatewayWorker(plan)` returns one plain JavaScript module
  (`GATEWAY_FILES.entry`, `.stackra/gateway/worker.js`) with the route table of every routed service and the gateway's
  code, modelled on Encore's API gateway for the Node target. It routes by mount (the longest prefix, stripped, as Workers
  for Platforms bundle mode does), then by method and path, most specific first; an unknown path is a 404 `not_found` and
  a wrong method a 405 `method_not_allowed` with `Allow`, in the Stackra error envelope; `/healthz` and `/readyz`
  aggregate every service, `/-/version` names its version, `/openapi.json` indexes each service's document, and a
  mounted service's own probes answer under its mount for the deploy smoke. The caller's `Authorization`, cookies and
  `Stackra-On-Behalf-Of` pass untouched; the gateway adds no credential and drops a caller's `x-stackra-gateway-*` and
  `x-stackra-internal-*` headers; it keeps or mints the request id and continues the W3C trace with a new span. A Workers
  service's facts now carry its HTTP `routes` (method, path, endpoint, anonymous), which the table is built from.
- 86f49d2: A service now accepts other services' calls from a configured list (STA-3565). The new `ConfigServicePrincipalsDriver`
  (`config`) answers the `ServicePrincipals` port from `ServicePrincipalsConfig.principals`
  (`identity.service_principals`), one row per calling service: its token subject, its `svc_` id, its
  `<product>.<member>` key and, for a tenant-bound service, its tenant. Runway renders the list per receiving service, so
  adding a caller is configuration, not code. Gen binds the driver by default in any service that declares
  `@stackra/app` and `@stackra/identity`. An empty list, the default, refuses every service token, as before; user tokens
  still pass. The driver does no I/O and imports no Node-only module, so it also runs on the Workers target.
- b78ff0c: Service tokens now run on every server runtime, including the Workers target (STA-3567). `ZitadelServiceTokensDriver`
  signs its RS256 JWT-profile assertion with Web Crypto instead of `node:crypto`, reads the same ZITADEL key file (PKCS#1,
  as ZITADEL issues it, or PKCS#8) from the secret store by name, and moves to the root entry. `./node` still re-exports it
  and `ServiceTokensConfig`, so existing imports keep working. A new fallback driver, `ClientCredentialsServiceTokensDriver`
  (`client_credentials`), gets the token with the OAuth client-credentials grant from the secret
  `IDENTITY_SERVICE_CLIENT_CREDENTIALS` (`clientId`, `clientSecret`). `ServiceTokensConfig.driver` chooses the driver;
  the default stays `zitadel`. In a generated service that field decides: gen no longer writes a `zitadel` default for the
  port, which the container would take ahead of config, so a follow-the-system default yields to any config field that
  selects its port's driver. The receiving side does not change. Gen's generated service wiring now takes
  `ServiceTokensConfig` from the root entry, so a Workers service does not load `./node` for it.
- 607d63b: Every runtime refusal code is in the error-code catalogue (STA-3950). The error-code reference has a Runtime section with a row, a cause and a fix for the code of every `Refusal` subclass under `packages/` (292 codes, grouped by kind), and gen's `ERROR_CODES` carries them with the new tool `runtime`, so `stackra explain payment_unknown` and the MCP's `explain` tool answer for them. `@stackra/repo-checks` adds the `refusal-catalogue` rule (`refusalCatalogueFindings`), which `stackra validate --repository` runs: a refusal with no row, or a row with no refusal, is a finding.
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
- 0e70a26: New package: the landing shell line `stackra/landing@0` (`@stackra/stackra-landing`, MIT, in `templates/landing`,
  STA-3668). An app built with Stackra alone turns a landing site on with one root runway entry
  (`surfaces.landing.shell: stackra/landing@0`, `content: assets/landing`) and needs no Figentra licence and no access
  to `os/landing@1`, which is unchanged. The line draws each path's experience document (an edge's published one, else
  the app's seed page) with the `@stackra/experience` blocks, then the home page sections, header links and routes its
  packages' `./landing` entries register (`LandingRegistry`), in English and Arabic, light and dark, with no HeroUI Pro.
  
  `@stackra/gen`: `emitSurfaceBundle` loads each surface package through its `./<surface>` entry (the export Runway's
  product build already checks), takes `resources: false` for a line that draws no resource pages, and `pages`, the
  seed documents it hands the line by path.
  
  `@stackra/cli`: `stackra gen` writes a `stackra/landing@0` surface's bundle from its `content` folder (`index.json`
  or `home.json` is `/`, `<name>.json` is `/<name>`; a file that is not JSON refuses the surface) and its packages, with
  no resources; `stackra dev` serves each Stackra line on its own port (console 3710, landing 3720).
- d80908e: A suspended or closed tenant is now refused in the tenancy step, the first step of every call (STA-3545). The new
  `TenantStanding` port answers where a tenant stands (`active`, `suspended`, `closed`); `MemoryTenantStandingDriver`
  knows every tenant it was not told about as active. What each standing blocks is configuration, `TenantStandingConfig`
  (`tenancy.tenant_standing`): by default a suspended tenant's actions are refused `tenant_suspended` while its reads and
  exports still run, every call of a closed tenant is refused `tenant_closed`, and the platform area is left alone so an
  operator can still act. `RegionGuardDriver` checks the standing before the region and now takes the standing port and
  its config as constructor arguments. The new `TenantStandingCheckDriver` is the standing check alone. Gen binds the
  `TenancyCheck` where tenancy isolates a service's calls and a real source is bound: the region guard over a placement
  map other than the memory one, else the standing check over a `TenantStanding` driver other than the memory one. A
  service with only the memory drivers binds no tenancy step, as before.

### Patch Changes

- b28861a: `Action({ rateLimit })` takes a window as well as a per-minute rate (STA-3604):
  `rateLimit: { max: 5, windowSeconds: 3600, by: "principal" }` allows five calls an hour for each caller. `max` is how
  many calls the window holds, `windowSeconds` its length, and `by` is `"principal"` (the default) or `"tenant"`. The
  per-minute shorthand `{ perMinute: n }` is unchanged and is the same bucket as `{ max: n, windowSeconds: 60 }`. The
  store gets the window as the bucket's refill rate, so a refused call's `retryAfterMs` is right for long windows
  (twelve minutes for an empty five-an-hour bucket, not a minute). `Action()` throws for a limit that mixes the two forms
  or is not whole numbers from 1. `stackra gen` refuses it with the new code `rate_limit_invalid`, listed in the
  error-code reference.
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
- 776b4fe: A generated docs site's search index now leaves room under a Cloudflare Worker's 25 MiB file limit. The index builds no sort tables (Fumadocs ranks results by relevance and never sorts by a field; the tables were a quarter of the file) and keeps a page's first 8 paragraphs instead of 24, each still cut to 240 characters, beside its title, description and every heading. Measured on the Stackra docs' pages, the index drops from 19.7 MiB to 9.0 MiB, and searches in English and Arabic find the same top pages. The build also deletes `api/search.data`, the copy of the index React Router prerenders for a fetcher, which the search dialog never reads, fails when any built file is 25 MiB or more rather than the index alone, and logs the index's size in every build (STA-3773).
- f01e48f: A generated docs site's search index now fits a Cloudflare Worker. The search route builds its own index: every page
  keeps its title, description, URL and every heading, but each paragraph is cut to its first 240 characters and a page
  keeps at most its first 24 paragraphs. The Stackra docs' full-text index was 34.3 MiB, over the 25 MiB a Worker serves,
  so the first docs deploy failed with "Asset too large". The site's build now also fails, with the file's size, when the
  index is still over 25 MiB, so the problem shows in the build rather than at deploy (STA-3773).
- ccc0fe3: Gen's `ERROR_CODES` lists the outbox's `actor_mismatch` refusal and the `system-actor-fallback` repository rule (STA-3981), each with its cause and fix, so `stackra explain` and the MCP's `explain` tool answer for them.
- f934edc: A config override of a built package now reads the package's options class from its `.d.mts`
  (`ConfigClass<NotificationsOptions, …>`), so `override target: "messages" | "delivery" = "delivery"` on
  `NotificationsConfig` is no longer `shape_unknown_type` (STA-3603). An override written as a union of string, number or
  boolean literals reads as that union: one that admits fewer values than the package's field gets its own `z.enum` or
  `z.union` of `z.literal` in `X$`, so `X$Check` holds, and one that admits a value the package's field does not is the
  new `shape_override_widens`, with the values the package admits in its fix. A union with a non-literal member is still
  `shape_unknown_type`.
- 6d76449: Gen's `ERROR_CODES` lists the `dev-only-defaults` and `worker-driver-closure` repository rules (STA-4029), each with its cause and fix, so `stackra explain` and the MCP's `explain` tool answer for them.
- 2881d96: `ERROR_CODES` is written again from the error-code reference page: the fix text of `probe_path_taken`'s row now tells you to declare a `Driver(HealthIndicator)` for a readiness check, so `stackra explain` and gen's docs line show the same fix as the page (STA-3903).
- 05f5e7f: `stackra gen` now refuses a service on `@stackra/outbox` whose `preview`, `staging` or `production` environment publishes integration events through the `broker` publisher (`outbox.publisher`'s default) while `queue.broker.driver` is `memory` (its default when unset), and warns of the same pair in `dev` (`outbox_broker_in_memory`, STA-3846). The memory broker is an in-process broker no inbox subscribes to, so the outbox relay handed each event to it and deleted the row, and the event never arrived. Set `queue.broker.driver` to `topic` on the service runtime (the local runtime serves the topics in dev too), `cloudflare_queues` on Workers or `valkey` on-prem, or set `outbox.publisher: inbox` for a single process. The Workers wiring tests of gen now run in the unit tier: they had the `.worker.test.ts` infix, which the unit tier leaves to the workerd tier, so CI never ran them.
- 33a32a6: Gen no longer binds `TenancyCheck` (tenancy's region guard, or its standing check) over a `TenantPlacement` or
  `TenantStanding` driver table that a config picks (`selectedBy`). `@stackra/tenancy` now ships a `postgres` placement
  store beside `memory`, picked by `tenancy.tenant_stores.placement` with `memory` as the default and the dev and test
  store (ADR 0541). The guard fails closed on a tenant with no placement, so binding it for that table would refuse every
  tenant call in `stackra dev`, in tests and in every app that has not placed its tenants yet. `hasRealDriver`, which
  `pipelinePorts` and `emitWiring` share, skips such a table. A service still gets the step over its own driver or a
  hosted package's non-memory table that no config picks, as before.
- 6d65c73: A service's engine wiring (the one Node runs) no longer lists a declared package's `./worker` driver candidates
  (STA-2877). Those entries import `cloudflare:workers`, so a service that declared `@stackra/database`, `@stackra/cache`
  or `@stackra/queue` failed its typecheck with TS2307 once those packages shipped Workers drivers. The Workers wiring
  (`wiring.worker.ts`) still lists them, and a worker member's wiring keeps them. Regenerate (`stackra gen`) such a
  service.
- 5961e4a: A service's own `HealthIndicator` drivers now join `/readyz` (STA-2877, ADR 0091 amendment of 2026-12-07). Gen binds
  each `Driver(HealthIndicator)` a service declares as a contribution (ADR 0457), one binding per class, so the runtime's
  `getAll(HealthIndicator)` lists it beside the packages' indicators and the probe route gen writes runs it. Before, such
  a driver became a candidate of a `contracts.HealthIndicator` driver table, which `getAll` never lists, and two of them
  with no selecting config could not be chosen at boot, so the observability guide's own readiness check never ran. A
  package's own `HealthIndicator` driver is unchanged (still a candidate its tests pick); a Workers wiring binds only the
  service indicators a Worker loads. Regenerate (`stackra gen`) a service that declares its own indicator.
- b4c6937: A service that declares `@stackra/tenancy` beside `@stackra/scheduler` gets the tenancy `CronScopes` driver as its
  default (STA-3671): the port had two drivers there (the scheduler's `memory` one, which holds no scope, and tenancy's)
  and nothing selecting one, so since the scheduler service is bound for the cron endpoints and the Workers Cron Triggers
  every boot failed with `UnresolvedPortError` (the golden path's Workers app answered 500 on `/healthz`).
- e89fdc8: Gen's `ERROR_CODES` lists the transport's three upstream refusals (STA-3923): `upstream_failed`, `upstream_unreachable` and `upstream_refused`, each with its cause and fix, so `stackra explain` and the MCP's `explain` tool answer for them.
- 959947a: The generated wiring (`.stackra/gen/wiring.ts` and the Workers `wiring.worker.ts`) no longer lists or imports a model factory as a partner. A `Factory<M>` extends `@stackra/database/testing`, which loads Vitest, and its pair is registered by the generated test setup and the seed entry only (as `registerModelPartners` documents). With the factory in the runtime wiring, a server loaded Vitest at boot, and a new `stackra create --target workers` app stopped at `stackra dev` with "Disallowed operation called within global scope" from Vitest's fake timers (STA-3765).
- 7e62664: `worker_driver_not_loadable` names the ports that are not available on Cloudflare Workers in this release
  (STA-3671): a service whose `KeyProvider` or `KmsClient` a Worker would lose is told so, why (both need the runtime's
  cloud role, and `ephemeral` keys would differ between isolates), what to do instead, and the issue that tracks a
  Workers driver. Every other port keeps the generic advice.
- 2c1e90d: On Cloudflare Workers, `KeyProvider` runs on its `secret` driver only (STA-3671, ADR 0188 amendment of 2026-12-08), and
  gen says so: a Workers environment that leaves `tenancy.tenant_keys.driver` or `store` unset, or sets `store: memory`
  (keys in one isolate), is refused (`worker_driver_not_loadable`), and one on `secret` whose Secrets Store refs do not list its root key
  (`STACKRA_TENANT_ROOT_KEYS`, or the name `rootKeysSecret` gives) is refused with the new code
  `worker_secret_not_in_store`. The Workers facts list that secret, so Runway binds it from the Secrets Store. `KmsClient`
  stays not available on Workers in this release, and its refusal now points to the `secret` KeyProvider.
- f67e722: Gen's `ERROR_CODES` lists the `gen-workspace-outputs` repository rule (STA-4012) with its cause and fix, so `stackra explain` and the MCP's `explain` tool answer for it.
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
- e8c0bf2: A driver a Cloudflare Worker may load now has its whole import closure checked (ADR 0542 amendment of 2026-12-09, STA-3921). The new `worker-driver-closure` rule runs in `stackra validate --repository`, so in `pnpm validate`. It reads every driver from the committed manifests. For each driver gen's Workers wiring keeps, it walks the static imports inside the workspace: relative imports, `#...` imports and `@stackra/*` packages. It fails on any `node:` module outside `WORKER_NODE_BUILTINS`, and on any package of the new `WORKER_NODE_ONLY_PACKAGES` (`pg`, `ioredis`, `sharp`, ...), and it prints the import chain. Before, only gen's `nodejs_compat` flag kept these drivers working, and a later Node-only import would have failed only at run time.
  
  `WORKER_NODE_BUILTINS` is now the one `nodejs_compat` allow-list, linked to Cloudflare's Node.js compatibility page. It gains `node:timers/promises`. `workerDriverClosure` returns a row per driver: port, driver, runtimes, whether a Worker may load it, and whether its closure is clean, with each violation's chain. `stackra validate --repository --json` reports the rows as `workerDrivers`. `runtimeImportsOf` and `checkWorkerDriverClosure` are exported too. The `DriverOptions.runtimes` docs and the gen README name the check.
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
- 9a976af: A service that runs `@stackra/scheduler` now has `SchedulerService` bound in its wiring, on the engine and on Workers. The generated Encore cron endpoints and the Workers Cron Triggers (`dispatchScheduled`) resolve it from the container, and nothing injects it, so every minute tick failed with "Nothing binds SchedulerService" (found by the golden path on local workerd, STA-3765).
- 96f0465: `stackra explain probe_path_taken` gives the same fix as the error-code reference: move the route, or declare a `Driver(HealthIndicator)` to add a readiness check that `/readyz` runs (STA-2705).
- 576ba5a: The error-code reference and `stackra explain` list `bypass-import`, the finding of the `bypass` phase of `stackra check`, and the reference says the `design` phase passes the design kit checker's rule through (STA-3633).
- daf2fba: The product API gateway Worker forwards a request body with `duplex: "half"`, which the fetch standard asks for when the body is a stream. Workerd forwarded it without, but Node refused the request, so a POST through the gateway answered 503 there. The runway gateway tests expect a bad mount at its own key, test a private service's own config with the gateway off, and give their service a valid runway (STA-3827).
- 8dd84ce: A signed inbound webhook whose body is not valid JSON is now refused with `WebhookPayloadInvalidError` (400, never retried) instead of a raw `SyntaxError` that answered 500 and made the provider retry forever. `WebhookReceiver` takes optional `Logger` and `Metrics` and, when they are bound, counts and logs failed signatures, unreadable bodies and unrouted event types (labelled by provider only, never with the body). The generated webhook route now calls `WebhookReceiver.assertRouted` when it is built, so an Integration with no registered webhook event stops the service at boot; the request path answers such an Integration 404 instead of throwing a `TypeError`.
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
- 2f9d5a2: A Workers service on the Hyperdrive database now boots with MikroORM's entity functions compiled ahead of time. MikroORM builds each entity's hydrators, comparators and key getters with `new Function`, which Workers forbid, so every request of a new `stackra create --target workers` app failed with "MikroORM generated an entity function at runtime, which Workers forbid" (STA-3765). Gen's Workers boot now imports `./orm-functions.worker` (a stand-in gen writes, with its types) and hands it to `HyperdriveDatabaseDriver.connect` as `compiledFunctions`; the CLI's Workers export (`stackra runway workers:export`, `stackra dev` on Workers and every Workers build) bundles the member's registrations with the esbuild of its wrangler, runs `compileOrmFunctions` of its `@stackra/database/node` in Node, and writes the module over the stand-in.
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [32bd94a]
- Updated dependencies [59bd64d]
- Updated dependencies [7974a56]
- Updated dependencies [b99673e]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
  - @stackra/tokens@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/support@0.37.0
  - @stackra/seo@0.37.0
  - @stackra/money@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/money@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/support@0.36.1

## 0.36.0

### Patch Changes

- e786245: Under `stackra dev`, the dev token reaches a fresh app's actions again instead of `403 scope_unresolved` (STA-3274
  follow-up, found by the create smoke test, STA-2829). A served call settles its caller's grants on the scope tree by
  node id, and a fresh dev database held no root node, so the dev owner's grant was dropped. `seedScopeRoot` (new,
  `@stackra/scope/node`) adds the root node at `ScopeConfig.root` when the tree has none, in a session over the root's
  path, and answers its id; the generated boot of a service with `@stackra/iam`, `@stackra/app` and `@stackra/scope`
  calls it, only for the dev user `devSignInUser` answers, and passes the root to `seedDevOwner`, which takes it as a new
  optional third argument. A dev database seeded before this keeps no stale grant: `seedDevOwner` rewrites its own
  owner grant at the next version when it names another id for the root's path. Run `stackra gen` to rewrite the boot.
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
- f895d14: On Cloudflare Workers, events now carry the verified producer of STA-1792, as on the engine target. `relayOutbox` takes
  the deployment identity as a second argument and connects the relay with it, so every envelope names its producer and
  the relay dead-letters an event its service does not publish. `consumeEventBatch` takes the queue's owning service as
  a third argument and hands each envelope to `InboxService.receiveFromTopic`, so a listener's `ctx.producer` is that
  service when the publishing relay's stamp agrees (before, it used `receive` and listeners never saw a producer). The
  event message schema keeps the envelope's `producer` stamp, which it used to strip. Gen's Workers entry writes both:
  `relayOutbox(container, { service, publishes })` with the member and its integration wire names, and
  `(batch, container) => consumeEventBatch(batch, container, "<owner>")` for each consumed event queue, with the
  service whose topic it is (`workerEventOwnersOf`). Both arguments are optional, so a hand-written entry keeps working;
  run `stackra gen` to rewrite a generated one.
- @stackra/errors@0.36.0
  - @stackra/money@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/support@0.36.0

## 0.35.0

### Minor Changes

- 7ebd2cf: A service's compiled migrations are committed, and an Encore deploy applies exactly the committed SQL (STA-2788). `stackra gen` still writes `.stackra/migrations/*.sql` and the Encore copy in `stackra-encore/<member>/migrations/`, but both are now committed output, like `stackra.manifest.json`: `stackra gen --check` fails on a changed, missing or leftover file, a write run removes leftovers in both folders, and a manifests pass no longer deletes them. Runway's Encore Cloud deploy ships those files as the source commit holds them and refuses a working tree whose gen wrote different, extra or missing SQL, so the SQL a pull request shows (and Squawk lints) is the SQL Encore runs. `stackra db migrate` holds a release to the same rule: on preview, staging and production, inside a git checkout whose `.stackra/migrations` differs from the commit (a changed, staged, deleted, untracked or ignored `.sql` file), it refuses with exit 1 before it connects; dev and test apply the stream as gen wrote it, and outside a checkout the shipped stream applies. To adopt: stop ignoring `**/.stackra/migrations/` and `**/stackra-encore/*/migrations/` in `.gitignore` (see Stackra's own), run `stackra gen` in every service and commit the compiled migrations before the next deploy; until then the deploy refuses.
  
  A package with migrations of its own also commits and ships their compiled SQL, `src/node/database/compiled-migrations/<module>_<NNNN>_<stem>[_<step>].{up,down}.sql`, each step byte for byte as a host service's stream holds it, checked by `stackra gen --check` the same way. A host's gen refuses a declared package installed from a registry whose shipped SQL differs from what its migrations compile to in the host (`migration_package_drift`), so the SQL a host applies is the SQL the package committed and Squawk linted; a package that ships no such folder (an earlier version) is compiled as before.
  
  `stackra validate --repository` accepts `tools/scripts/squawk-baseline.jsonc` as JSONC (`MUST_STAY_JSONC`): its reader, the Quality Gate's dependency-free `squawk-baseline.mjs`, has no YAML parser.
- 452d2d1: Every service that runs as a generated Encore app now gets a thin wiring suite (ADR 0182 decision 3, STA-2838). Gen
  writes `.stackra/tests/encore-wiring.test.ts` and `.stackra/vitest.wiring.config.ts` for a service with its Encore
  service declaration, no authored `src/main.ts`, and `vitest` and `@stackra/vitest-config` declared. The suite checks the
  wiring only: the service and its name, the boot from the root module, every generated endpoint, CronJob, topic and
  subscription, the service database with each model table migrated, and every raw route `api.ts` declares (its CORS
  preflight is 204; a route no anonymous caller may reach refuses a call without a credential, and one whose bearer token
  does not verify, before it runs: 401 or 403 `request_refused`, or 429 `rate_limited`). The routes come from the same list
  `api.ts` is written from (`encoreAdapterTargets`, hosted packages included). In typed mode (STA-2934) an action or query
  sits behind the gateway and the app's auth handler, so the suite checks it as an exported endpoint and probes only the
  raw controllers. The suite sends no valid credential, so it changes no data, and loads the service's generated
  environment and database files before the server app. `@stackra/gen` exports `ENCORE_WIRING_TEST`,
  `ENCORE_WIRING_CONFIG` and `emitEncoreWiringTest`; the generated `api.ts` is unchanged.
- 9648943: The migration DSL now drops and renames through expand and contract steps, so zero-downtime removals no longer need raw `schema.sql` (STA-1406, ADR 0159 decision 3). `t.dropColumn(column, { after, type })`, `t.finishRenameColumn(from, to, { after, type })`, `schema.finishRename(from, to, { after })` and `schema.drop(table, { after })` are contract steps: each opens its transaction with a release gate that refuses the migration while the migration named in `after` was applied under the release this run applies, or while the run of another release that finished last does not hold `after`, and `after` becomes one of the migration's edges, so gen orders the two and refuses an unknown id. `stackra db migrate --release <id>` (else `STACKRA_RELEASE`, else the checkout's commit) names the deploy's release, records it on each `schema_migrations_history` row (new `release_id` column) and, outside dev, preview and test, sets `stackra.migrate_from_version` and `stackra.migrate_release`; a retried deploy of the same release and a run naming no release are refused, and so is every later release while the run of another release that finished last does not hold `after`, which covers a failed deploy (each named forward-only run that applies every pending file records its release and when it finished in the new `schema_migrations_releases` table, so a failed deploy never counts as serving) and a rollback (an older release finishing a run again holds the step until a release holding `after` finishes last). "Finished" means the migrate run completed, so the pipeline runs `stackra db migrate` right before it rolls the release out. A run that would apply `after` and the contract step together is refused before any change, and a forward-only run naming no release is refused before any change on a database that already has applied migrations only while a pending file holds a contract step, with a message that says to pass `--release <version or commit>` or set `STACKRA_RELEASE`; plain additive files apply with no release named as before; the gate passes on a fresh database and wherever Encore's runner or a test applies the files. The data gate and every backfill batch run with `row_security` off, so a role that row-level security would filter, or one without SELECT on the table, fails with a refusal naming both causes instead of counting no rows. `t.renameColumn(from, to, { type })` adds the new, nullable column (no default, generation or NOT NULL) with a `trg_<table>_<from>_<to>` trigger that keeps both names equal on every write, and `schema.rename(from, to)` renames a table and leaves a `security_invoker` view under the old name, so the release before the rename keeps reading and writing. `t.check(name, expression)` adds `ck_<table>_<name>` (`NOT VALID` plus a validation step on an existing table), `t.exclude(name, elements, options)` adds an `ex_<table>_<name>` exclusion constraint to a new table, `t.timeRange(name)` is a `tstzrange` column, and `t.dropIndex` and `t.dropCheck` drop what an earlier migration built, each with a dev inverse.
  
  The new `Backfill` kind (`database/backfills/<name>.backfill.ts`) is the data half of a contract step: `Backfill({ key, table, pending, set?, by?, batch?, pause? })` runs in keyset batches through `runBackfill(type, session)` or `backfill(type, { maxBatches })` from `./node`, moving its cursor in each batch's transaction, pausing between batches, and keeping its progress in the new `database.backfill_runs` ledger (migration `database.0009_create_backfill_runs`), so a queue job runs a slice and queues itself again until it is finished. `pending` and `set` are one-line SQL fragments of the declaration (no `;`, `?` or `$$`), composed into the batch statements once when the class is declared; every value a run handles (the key, the cursor, the batch's keys and size, an error's code) is a bind parameter: a `BackfillSession` runs `query(sql, params)` with `?` placeholders (an array fills an `in (?)` list, as MikroORM's `execute(sql, params)` does), and `apply(batch)` writes through `batch.execute(sql, params)`, with `batch.where` (`"id" in (?)`) and `batch.params` (`[keys]`) selecting the batch's rows. `schema.requireBackfill(key, { table, pending })` refuses a contract step while any row is still pending. Gen, the `base-matches-suffix` lint table and the module-group check know the `backfill` kind.
- 06b5fea: The entity of a model field typed through the `@Field(zod)` hatch now takes its ORM type from the field's migration column, not always `json`. The migration owns the column type (ADR 0159), so `t.string`, `t.enum` and `t.uuid` columns are `string`, `t.integer` is `integer`, `t.bigint` is `bigint`, `t.decimal` is `double`, `t.boolean` is `boolean`, `t.timestamp` is `datetime` and `t.jsonb` stays `json`. A hatch with no column found keeps `json`.
  
  Before, the ORM stored every hatch value JSON-encoded, so a date like `"2026-11-01"` was written with its quotes. GEO's `varchar(10)` column and any `t.enum()` column with a check constraint refused every such write, in production too. In core the same latent bug sat on `StoredView.sharing` and `StoredView.layout` (panel) and `AuditLogEntry.outcome` (access-log); their committed `src/node/entities.gen.ts` now type them `string`.
  
  Gen prints one `info` line per hatch field whose type is taken from its column, for example `info hatch_column_type AuditLogEntry.outcome: stored as string, from t.enum() in <migration file>`. It is a notice: it never blocks and is not counted among the warnings.
  
  `hatch_column_unmapped` is the one refusal: a hatch whose column is added with a method that has no ORM type (`t.tsvector`, `t.point`, `t.polygon`, `t.line`). It names the model, the field and the migration, and blocks at once.
  
  A bump can change `entities.gen.ts` for such fields in a member that passed gen before (`json` becomes `string`, `integer` and so on); regenerate and commit it. A member with a hatch field on an unmapped column can also surface `hatch_column_unmapped`.
- a9ec0c3: Gen refuses a service that could boot a deployment as `dev` (STA-1571). `authored_main_environment`: a v2 service that
  runs `@stackra/app` from an authored `src/main.ts` gets no generated `environment.ts`, so an unset
  `STACKRA_ENVIRONMENT` would read as `dev` there; delete `src/main.ts` so gen writes the server entry (STA-344), or drop
  `@stackra/app`. `app_version_floor`: an installed `@stackra/app` older than `0.34.0` (`APP_ENVIRONMENT_FLOOR`, the first
  release that exports `providePlatformEnvironment`) cannot load the `environment.ts` gen writes; upgrade `@stackra/app`
  with the rest of `@stackra/*`. The floor is never above gen's own version.
- ef01538: The five gen checks staged as warnings in 0.19 now refuse everywhere, as promised for 0.20 (STA-2808): an action at L0
  or L1 (`action_risk_below_write`, ADR 0099), a query above L1 with no written reason (`query_above_l1`), an L3 or L4
  user action with no `stepUp` (`step_up_missing`, ADR 0406), a client write with no written `idempotency`
  (`idempotency_missing`, ADR 0136 decision 3) and an owned model whose table no migration gives `t.belongsToTenant()`
  (`model_tenancy_migration_missing`, ADR 0239). Each blocks the run and nothing is written; before, they printed as
  warnings unless `STACKRA_GEN_STRICT=1` was set, so an app could ship tenant data without row ownership and still pass
  gen. Before taking this version, run `stackra gen --check` with `STACKRA_GEN_STRICT=1` on your current version:
  whatever it refuses, other than `call_isolation_missing`, is what this version refuses. The fix line of each refusal
  says what to write.
  
  `call_isolation_missing` (STA-2807, new in 0.34) keeps its warning cycle, so `STACKRA_GEN_STRICT`, the `strict` option
  of `generate()` and `generateMember()`, and `@stackra/repo-checks`' `gen-strict-env` rule stay until it blocks too.
  
  The generated `.stackra/tests/tenant-isolation.int.test.ts` no longer collects and prints `assertRowSecurity` warnings:
  the audit fails on a gap itself (strict by default since the tenancy contract step).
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
- 5143aaf: A topic no longer proves who sent an event on its own, and an incomplete erasure now says so wherever completeness is read (STA-1792, STA-2629).
  
  Producer: `OutboxRelayService.connect` takes the wire names its service publishes (`{ service, publishes }`; the generated boot passes the built manifest's integration events, hosted packages' included) and dead-letters at once, unpublished, an event message of any other wire name (code `event_not_published`, log `outbox.message_foreign`). A consumer imports another service's event class to listen to it, and its topics for its subscriptions, so without this it could send that service's event on that service's topic. The new `InboxService.receiveFromTopic(envelope, owner)` takes the topic's owner as the verified producer only when the relay's stamp names the same service, and otherwise delivers with no producer; generated Encore subscriptions call it instead of `receive`. Regenerate each service (`stackra gen`) so its boot passes `publishes` and its subscriptions call `receiveFromTopic`.
  
  Erasure: `SubjectErased` gains an optional `unredacted` count (`privacy.subject.erased.v1`, additive), and the erasure saga lists the held outbox messages it could not redact as a `kept` entry (`outbox.message`, reason `unredacted`) on its receipt, on `SubjectErased` and on the `ServiceAcked` a cross-service erasure waits on, so the waiting service's `AllServicesAcked.kept` shows them; it also logs `privacy.erasure_unredacted` (the erasure id and the count only). `KeptRecords.reason` and `KeptRecords$` accept `unredacted`. `EraseSubjectWorkflow` takes the `Container` as an optional fourth constructor argument (generated wiring passes it; a saga built by hand with the three 0.34 arguments still compiles and records the count, without the log line).
- 5143aaf: A listener now learns which service published an event from what the transport verified, never from the event (STA-1792, ADR 0509 decision 7, ADR 0511 decision 11). `ListenerContext.producer` is set only by `EventBus.deliver`'s new third argument; a `producer` key in the metadata is dropped and a dispatched event has none. The outbox relay stamps `EventEnvelope.producer` from the deployment identity the generated boot passes (`relay.connect(container, { service: "<member>" })`), never from the stored message. `InboxService.receive(envelope, producer?)` takes the verified producer from its caller: each generated Encore subscription passes its topic's owning service, `RelayInboxService` the verified cross-app signer, and the in-process publisher its own relay's stamp. A cross-app delivery still never sends `producer`. In tests, `deliverRemoteEvent(Type, fields, meta, producer)` delivers as that service.
  
  Breaking for `@stackra/actions`: the interim `ApprovalGrantOrigin` port is removed. `ApprovalExecutorListener` acts only on a delivery whose `ctx.producer` is the service named by the new `ApprovalsConfig.storeService` (key `actions.approvals`, set in runway); left empty, it acts on none. A service that bound an `ApprovalGrantOrigin` driver drops it and sets `actions.approvals.storeService` to the approval store's member.
- 4f170a1: A field that rests encrypted can no longer reach the search index as plain text (STA-2241). The index reads the loaded
  row, which holds a `HasEncryptedFields` field opened, so a `@Searchable` path to one would store its plain text in the
  search columns, hand it to the embedder of a `semantic: true` facet and show it in snippets. Gen now refuses
  `searchable_field_encrypted` when an own model's text, filter, sortable or range path ends at an encrypted field (its
  own, an own base model's, or one reached through a relation to an own model), with a fix that drops the path and points
  at `HasEncryptedFields({ lookup })` and `whereEncrypted`. `@stackra/search` refuses the same at runtime with
  `refuseEncryptedSearchPath`: `searchDocumentOf` (so indexing and the semantic passage) and `SearchIndex.snippets` throw a
  `TypeError` naming `searchable_field_encrypted` before any opened value is read, also for a package model gen could not
  see. `HasEncryptedFields`' contract names the refusal. ADR 0465 (decision 5).
- 4e996d1: A service's runway queue settings now reach its generated Encore subscriptions (STA-2050). Each queue's subscription
  gets an `ackDeadline` equal to the largest `visibilityTimeoutSeconds` any environment of the service's `runway.yaml`
  gives the queue, so a job that runs longer than 30 seconds is no longer handed to a second worker. A `dlq: false` on a
  job queue is the new warning `queue_dlq_unsupported`, since Encore always dead-letters a message once its retries run
  out. Discovery fills the new `MemberIR.queueSettings`, and `QueueSettings` is exported. Runway's service environment
  schema documents that a queue's settings size the Encore subscription its jobs ride.
- 06dfe27: `stackra explain <code>` explains any code gen, `stackra check` or Runway prints: its cause, its fix, a link to its section of the error-code reference and the command that shows the finding again (`--json` for the data). A `stackra check` finding pasted as printed, `<tool>/<rule>` (`repo-checks/imports`), explains its rule. A mistyped code exits 2 with the closest codes. The local developer MCP serves the same command as its read-only `explain` tool (STA-2891).
  
  Every gen finding now prints a third line, `  docs: <link> (stackra explain <code>)`, linking the code's section of the reference. `@stackra/gen` exports the catalogue behind it: `ERROR_CODES` (copied from the reference page by apps/docs `pnpm error-codes:write`, and checked against it), `ERROR_CODES_PAGE`, `errorCodeEntry`, `errorCodeDocs` and the type `ErrorCodeEntry`.
  
  `@stackra/console`'s `ConsoleConfig` takes an optional `docs`: the link an error screen (and `--json` error) shows when neither the error nor its command names one. `stackra` sets it to the troubleshooting page, so every `stackra` command error carries a docs link.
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
- 8e0fd54: Run the scheduler from Cloudflare Cron Triggers on the Workers target (ADR 0542, STA-3397).
  
  - `@stackra/scheduler/worker` `dispatchScheduled(controller, container, plan, tasks?)` runs what the generated plan says
    for the expression that fired: `tick` at the firing's scheduled time (with or without the cron actions), `fire` for
    each cron action key, then the named minute tasks the entry hands it (`relay`, `workflows`). A late firing runs the
    slot it was scheduled for; overlapping firings push each run once (the tick lock plus the fire record). An
    unplanned expression is reported as `CronTriggerUnplannedError` and a task with no handler as
    `CronTriggerTaskMissingError`; each firing logs `scheduler.cron_dispatched` and records `scheduler.cron.*` metrics.
  - `SchedulerService.fire(key, at?)` takes the instant whose slot fires; the engine's CronJob call is unchanged.
  - `scheduler.workers` gains `maxTriggers` (default 5) and `tickCron` must be five valid cron fields.
  - `runScheduleConformance` (`./testing`) is filled: seven cases every `ScheduleDriver` passes; the memory driver skips
    `schedule.transaction`.
  - `PostgresScheduleDriver` and `PostgresWorkflowJournalDriver` declare `runtimes: ["node", "worker"]`.
  - `@stackra/gen`: `workerCronsOf` plans the Cron Triggers (`tick` or `triggers` mode, grouped expressions, the
    `relay` and `workflows` tasks, a fallback to `tick` past `maxTriggers`), `cronTriggerPlanOf` turns them into the
    plan the entry embeds, `checkWorkerCrons` warns on the fallback or on settings the Workers environments disagree on,
    with `WORKER_CRON_DEFAULTS`, `WORKER_CRON_TASKS` and the `WorkerCronPlan` type.
    Each trigger is written in Cloudflare's form: the day of the week by name (Cloudflare counts 1 as Sunday), and an
    action that sets both the day of the month and the day of the week stays with the minute tick.
  - `@stackra/workflow`: `tickWorkflows(container, at)` runs one native runner pass from the minute trigger.

### Patch Changes

- a9ec0c3: A service that runs an action (its own or a hosted package's) now gets the `actions.audit` config row (`AuditConfig` of
  `@stackra/actions`) in its generated wiring, so the pipeline knows the running environment from `STACKRA_ENVIRONMENT`
  and refuses an unaudited action outside `dev` and `test` (STA-1571). The row is added only when the declared
  `@stackra/actions` manifest lists `AuditConfig`, so an older version adds nothing. Regenerate (`stackra gen`).
- 22c9a21: `MediaLibrary` now enforces the ADR 0222 scan gate: an unscanned file is never served. `claim` and `store` place a
  file at its bucket path only after the `FileScanner` that `media.scanner` picks called it clean while it waited under
  `uploads/`. An infected file is deleted and refused (`UploadRejectedError` reason `malware`), as is one the scanner
  cannot scan (`unscannable`). A pending verdict (GuardDuty before it has tagged the object) keeps the file unplaced and
  raises the retryable `ScanPendingError`, so the same claim succeeds later; a `store` that waits becomes an upload into
  the bucket that `claim({ id: error.upload }, bucket)` finishes, retention included. `MediaFile` gains `scan`
  (`clean` for every file the library places), and `temporaryUrl` links only a clean record: a record stored before
  this change is scanned on its first link and refused with `ScanPendingError` or the new `FileBlockedError` when it
  is not clean.
  
  The `memory` scanner (the default, which finds only the EICAR test file) is refused outside `dev` and `test`:
  `MediaConfig` gains `environment`, read from `STACKRA_ENVIRONMENT` in the runtime only through the one environment
  reader of `@stackra/config` (a runway or test value for it fails boot), and a `preview`, `staging` or `production`
  boot with `media.scanner: memory` fails with `ConfigInvalidError` on `scanner`. Set `config.media.scanner` to
  `guard_duty` or `clamav` for each deployed environment in runway before upgrading. The `guard_duty` scanner now pins
  GuardDuty's verdict to the bytes the library places: it reads the tag of the object version it heads, and a clean tag
  counts only when that version holds the caller's bytes; otherwise the verdict is `pending` and the next claim reads
  the object anew. It requires a versioned bucket: an object with no version is refused with a `TypeError` (the claim
  keeps the upload). Its role needs `s3:GetObject`, `s3:GetObjectVersion` and `s3:GetObjectVersionTagging`.
  
  Breaking for code that builds `MediaLibrary` by hand: its constructor takes the scanner as a fourth argument
  (`new MediaLibrary(disk, config, clock, new MemoryFileScannerDriver())` in a test). Gen's wiring binds it
  (`PLATFORM_BINDINGS` now lists `FileScanner`), with the memory scanner under `.useDrivers("memory")`. Record the
  returned `MediaFile` with its `scan`, and let the CDN serve `public/*` only, never `uploads/*`.
- 252effa: A service made by `stackra new service` now passes its first `stackra gen` (R1 and R2 of the 0.34.0 CLI test matrix,
  STA-3471, STA-3472). The service declares every package the files gen writes for it import (`@stackra/actions`,
  `cache`, `config`, `console`, `database`, `events`, `queue` and `storage`, beside `app`, `container` and
  `contracts`), with its dependencies in key order, and maps `#schemas/*` to `src/schemas/`, so a service-level options
  schema resolves. Written into an existing workspace, the service also adds the `catalog:` entries it names that the
  workspace's catalogs lack to `pnpm-workspace.yaml` (the three PGlite test peers of `--data`, at the versions the CLI
  ships), keeping the file's comments and entries, and lists them under "Changed:"; `pnpm install` then resolves them
  instead of failing with `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`. The `module`, `model` and `migration` scaffolds
  do the same for the packages they declare, and a tenant-owned model in a service that runs `@stackra/tenancy` brings
  the `test:int` script and the Postgres container peers the generated isolation test runs on. When gen refuses
  undeclared packages, it now also names the console a package's commands need and the packages of the server
  contributions it binds for a declared package (the query cache evictor of `@stackra/actions` that comes with
  `@stackra/cache`) in the same run, instead of one more layer per run.
- 1f9406f: A read addressed by more than one argument (an athlete and a term, an athlete and a filters object) is now one
  generated query a screen reads with `useQuery` (STA-2943, ADR 0260 amendment of 2026-11-30). The route path a
  `remoteQuery` or `queryRef` names stays in its type (`QueryRef<I, O, Path>`), so `useQuery(AthleteAttendanceQuery,
  { athleteId: picked ?? null, filters })` accepts a route `:param` that is not there yet and waits, sending nothing,
  until it is; every argument is in the cache key `[key, input]` and in the call. New types `UseQueryInput` and
  `PathParams`. The server now reads a GET query field that is an object from the JSON text the client sends for it, and
  gen's `openapi.json` declares such a field with `content: application/json` instead of an exploded `schema`.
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
- 8e0fd54: Run jobs and integration events on Cloudflare Queues for a Workers service (ADR 0542, STA-3397). `@stackra/queue/worker`
  fills the `cloudflare_queues` broker publisher (the producer binding named by `queue.broker.cloudflareQueues`, a message
  cap and Queues' delay) and the `cloudflare_queues` queue driver (job rows, dead letters and batches stay in Postgres; the
  message is a wake-up for its row and never carries the job's input; a delivery claims its row once, a job not due is retried for the time left, a settled one is acknowledged with the new
  `JobSettledError`, and a job due past Queues' 12-hour cap hops), `consumeJobBatch` (the same job runner the engine's
  `QueueWorkerService` now calls, `runClaimedJob`) and `publishDueJobs`, the minute sweep of overdue jobs. `queue.cloudflareQueues`
  adds `commitGrace`, `sweepAfter` and `sweepLimit` with defaults, `BrokerMessage` takes an optional `delaySeconds` hint, and
  `runBrokerPublisherConformance` is filled and passed by the memory, generated-topic, Valkey and Cloudflare Queues
  publishers. `@stackra/outbox/worker` fills `consumeEventBatch` (the inbox dedupes redeliveries) and `relayOutbox` (relay
  passes until one handles nothing, within a Cron Trigger's limits), and its Postgres outbox, delivery, change feed, inbox, device sequence, offline cap and replica log drivers
  declare `runtimes: ["node", "worker"]`. gen fills `workerQueuesOf`: one consumed queue per job queue and one per
  integration topic the service publishes or subscribes, named as the engine names the topic, with the same binding rule
  the runtime reads. The engine target behaves as before.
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
- Updated dependencies [31613c2]
  - @stackra/contracts@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/money@0.35.0
  - @stackra/support@0.35.0

## 0.34.0

### Minor Changes

- 5421db6: An existing Encore app keeps its applied migration history (ADR 0159 amendment of 2026-11-30, STA-2936). A service module may hold the raw-SQL files its databases already applied, unchanged, in `src/modules/<key>/database/applied/` (`<version>_<name>.up.sql`, with a `.down.sql` beside it when there is one). `stackra gen` writes them byte for byte under their own names at the head of `.stackra/migrations` and the Encore copy, never compiles them (so the column-comment and schema rules do not apply, and their tables may stay in `public`), and numbers every compiled step after the highest adopted version, so a database that recorded versions 1 to N applies only N+1 onwards. Each file is locked in the manifest's `migrations` section as `<key>.applied_<name>` by its bytes. New refusals: `migration_adopted_late` (a file added after a compiled migration or a later version was locked), `migration_adopted_twice`, `migration_adopted_layout`, `migration_adopted_name`, `migration_adopted_version_twice`, `migration_adopted_down_orphan` and `migration_adopted_encoding`. `MigrationUnit` gains the optional `adopted` field and `compileMigrations` returns the `adopted` paths.
  
  The validator accepts a product's layout: a service inside a product folder (`services/<product>/<name>`, its runway file read as a service's and its key its own folder in the root runway's placement) and a deployed platform integration under `packages/integrations/<platform>`, which is `tier:app`, whose runway file is read as an app's, and which gen reads as an app when it has no `define*` call. `runwayKindOf` takes the member folders as an optional second argument and `checkRunwayFiles` takes `members`.
- ad7feef: The console of a created app is written by gen (A50, ADR 0515 decision 3). `emitSurfaceBundle` (`@stackra/gen`) builds
  the bundle of a surface on a Stackra line from the services' committed manifests: `resources.ts` and the clients its
  pages read (as an app's `emitResources` and `emitClients` write them, the clients beside it instead of
  `#stackra/clients/*`) and `bundle-entry.ts`, whose default `register(shell)` registers the panel pages, the recorded
  resource trees, the resources' routes and a navigation link for each resource with a `navigation` entry, then each
  surface package's `./console` entry. `stackra gen` at a workspace root with a root runway writes it into
  `.stackra/surfaces/<surface>/` (`writeSurfaceBundles`); `--check` skips it, as the folder is never committed.
- 781b4c5: `stackra db diff` derives a model's trait columns from its traits, the static form of `traitsOf`. Each column-writing trait (`HasPublicId`, `Timestamps`, `UserStamps`, `SoftDeletes`, `Archivable`, `Versioned`, `HasTree`, `HasMetadata`, `BelongsToTenant`, `BelongsToTenantOrPlatform`, `HasOwner`) gives the columns and indexes its migration macro writes, with the macro's type and nullability, over the field the checker read: a `HasTree` model now agrees with `t.tree()` (`ltree` path, nullable on an existing table, GiST index, `varchar(33)` parent with its index) instead of reporting `column_type tree_path` and `undeclared_index idx_<table>_parent_id`, and a `Partitioned({ by })` model agrees with `t.partitionBy`'s BRIN index. The blanket tolerance of `tree_path` and `metadata` on every table is gone, so those columns on a table whose model lacks the trait are now `undeclared_column`, and a `HasTree` table whose path is not `ltree` or lacks its GiST index is reported. A `version` field is typed `integer` only under `Versioned`. New exports: `TRAIT_COLUMNS`, `traitColumnsOf` and the `TraitColumns` type; `SchemaSnapshot` columns may say `nullable: "either"` and indexes `optional`. Discovery keeps the constant properties of a trait's object argument when another is not constant (`Partitioned({ by, retain: Duration.days(400) })` keeps `by`).
- 77c2cd9: **`@Deprecated` marks what is going away, and gen records it and warns where it is used** (ADR 0131 decision 4,
  STA-2836).
  
  - `@stackra/validation` exports `@Deprecated({ since, sunset, replacement })` for a class (an action, query, event,
    settings group, service or any kind whose identity the manifest locks) or a field of a shape (a schema, an event, a
    setting). It records only, and throws on import when the terms are malformed or the sunset is inside the window. A
    model trait takes the same terms as `createTrait`'s `deprecated` option.
  - `@stackra/contracts` exports the window: `earliestSunset(since)` (the next minor before 1.0, the next major after,
    six months for a date version), `deprecationProblem(value)` and `sunsetReached(sunset, now)`, with the `Deprecation`
    and `DeprecationProblem` types. `StackraManifest` gains the optional `deprecations` section.
  - `stackra gen` records each deprecation in `stackra.manifest.json` (`deprecations`, plus `deprecated` on the action's
    and event's entry and `deprecated: true` on the field's JSON Schema), marks the operation `deprecated` in
    `openapi.json`, and writes a `@deprecated` line on the descriptor, client member and event class of each consumer's
    generated client. It warns `deprecated_use` where a member injects, listens to, extends or composes something
    deprecated (its own, a dependency's or a consumed service's), and `deprecation_past_sunset` when the member's version
    reaches its own sunset. It refuses `deprecation_invalid`, `deprecation_window_short` and `deprecation_not_constant`.
  
  Nothing changes for a member that deprecates nothing: its manifest gets no new section. The policy is on the docs
  page Deprecation policy (`customers/deprecation`).
- a401fbe: `stackra dev` no longer opens the service runtime's dashboard in a browser and no longer names the runtime's vendor
  in its own text (plan item A48). A service's dev run starts the runtime with `--browser=never` and, when the dev facts
  (`.stackra/dev/ports.json`) give a gateway port, with `--port=<port>`, so a lane above 0 serves on its shifted port.
  The runtime's start banner, its dashboard and MCP address lines and its "new release" notice are taken out of the
  output and `stackra dev: the API is running at <url>` is printed instead; every other line passes as written.
  `stackra dev --verbose` (or `STACKRA_VERBOSE=1`; a root run hands it to its members through turbo) shows the raw
  output. The refusal before gen ran, the "cannot start" message, the doctor rows (`service runtime CLI`, formerly
  `encore CLI`; the `mise tools` row lists the runtime's mise key as `service runtime`) and gen's `wrote` lines (the
  runtime's generated files are one count line) use neutral names.
  
  Gen's refusal `encore_app_stray` is renamed `service_app_stray`, and its text and the `cron_job_collision` message no
  longer name the runtime's vendor. Compatibility: a script that matches the printed code must match the new name;
  nothing in core matched the old one. The `encore.app` file and the generated folder keep their names. (The other
  refusal, `encore_app_missing`, is removed with the runway's engine block: see `runway-engine-block-removed`.)
- a0f3ad6: The seeded dev user of `stackra dev` now holds a role, so its dev token reaches a service's actions once
  `AccessControl` is bound to IAM instead of answering 403 (STA-2810). `stackra dev` names the user in the dev key set
  (`stackra_dev_user`); `devSignInUser` (`@stackra/app/server`) answers it only where the one
  environment reader answers `dev` and refuse the dev keys anywhere else; `seedDevOwner` (`@stackra/iam`) writes that
  user an owner-at-root policy snapshot (version 1, never replacing a held one); gen's boot of a service that runs
  `@stackra/iam` and `@stackra/app` seeds it once the database is connected.
  
  Compatibility: additive. Deployed services boot as before (no dev keys, so no dev user and no seed); a dev key set
  without `stackra_dev_user` seeds nothing.
- 741de3c: Lock each Encore resource name of a service in its manifest and let a converted service adopt an existing Encore app's
  names (STA-2933). The manifest gains `encore.resources` (service, database, topics, subscriptions, CronJobs, buckets,
  each with its subject, class and name) and `stackra gen --check` fails with `identity_changed` when a locked name
  changes, unless the class carries `@Renamed(<the locked name>)`. `defineService({ encore })` (new `EncoreNames` type)
  adopts the names an existing Encore app already uses and `paths.prefix`, the root of the derived routes in place of
  `/<area>`; `encore` must be written inline (a reference such as `encore: NAMES` is refused, never dropped), and a
  `defineService` argument that is not static data (a shorthand `{ encore }`, a spread, a reference) or an adopted name
  written as a reference is refused rather than read as no names; unknown
  keys, names Encore refuses and collisions are refused (`runtime_name_unknown`,
  `runtime_name_invalid`, `runtime_name_collision`). Every Encore emitter names a resource through the new `encoreNameOf`,
  so derived names are unchanged; regenerate a service's manifest once to record its section.
- cf7a1e7: A converted Encore service keeps the app's own cache keyspaces beside the generated cache (STA-2949): a keyspace the
  app declares itself (an `IntKeyspace` counter, idempotency keys, one-time codes) is listed in
  `defineService({ encore: { keyspaces: { "<subject>": { name, cluster, declared: "elsewhere" } } } })` (new
  `EncoreAppKeyspace` type), each on the cluster it names, evicting or `noeviction`. Gen never declares, renames or
  refuses it as unknown; it is a manifest row with `declared: "elsewhere"` and its `cluster`, its key pattern locked like
  any name and its cluster free to move. One on a generated subject, not declared elsewhere, or with a name Encore refuses
  is `runtime_name_invalid`; two keyspaces with one key pattern on one cluster are `runtime_name_collision`.
  `provideEncoreCache(member, operations)` now takes the member key and keeps one slot per member, so two members in one
  process never share keyspace calls; the `encore` driver runs on the member the new `cache.encore.member` option names,
  or on the only member that provided calls. Regenerate `stackra-encore/<member>/cache.ts` with `stackra gen`.
- 669ea0d: A service's generated Encore app now declares the cache, secrets and buckets its runtime drivers use (STA-2935):
  `stackra-encore/<member>/cache.ts` (a `CacheCluster` and its entries and sets keyspaces) when runway selects
  `config.cache.driver: encore`, `secrets.ts` (one `secret()` per `@Secret` name) when runway selects
  `config.secrets.store: encore`, and `buckets.ts` (one `Bucket` per `.bucket.ts` class). Their names are recorded and
  locked in the manifest's `encore` section, and an existing app's names can be adopted with
  `defineService({ encore: { cluster, keyspaces, buckets, secrets } })`. New runtime drivers run on them without importing
  `encore.dev`: `encore` for `Cache` (`@stackra/cache/node`), `encore` for `SecretStore` (`@stackra/config`) and
  `provided` for `EncoreBucket` (`@stackra/filesystem/node`, picked by `filesystem.encore.bucket`). A cache tag or cover set is never cut short of its longest live entry by a concurrent add, so `forgetTag` and
  `forget` always find it. An adopted cache cluster states its eviction policy
  (`cluster: { name, evictionPolicy }`, new `EncoreCluster` and `EncoreEvictionPolicy` types), which gen declares and locks
  beside the name, or is shared by several services of one app with `cluster: { name, declared: "elsewhere" }`, referenced
  through `CacheCluster.named`; a bare cluster name is refused.
- 83f6a35: A service in typed Encore mode (`defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed } } })`) gets
  `api<Input, Output>()` endpoints typed by wire types written from the manifest's schemas, `auth: true` unless the action
  lists the anonymous actor, answered by a generated `answerTyped` that maps the app's verified auth data to the actor, so
  the app's own Encore auth handler, its typed dashboard and `encore gen client` all work. Each typed answer declares
  `cacheControl: Header<"Cache-Control">`, so every authenticated answer is `private, no-store` (ADR 0325 rule 22). Raw
  mode, the default, writes exactly what it wrote before. New refusals: `service_endpoints_invalid`,
  `endpoint_actor_unresolved`, `typed_endpoint_stream`, `typed_endpoint_shape`, `typed_endpoint_query_shape` and
  `typed_endpoint_reserved_field`. The generated `answerTyped` hands the auth data and the declared `keyFields` to
  `serveTypedCall`, so an API key is refused; the `~encore/*` tsconfig path is read as JSONC (STA-2934).
- 72b14d3: Locked migrations are frozen (ADR 0159, STA-2160). A service's `stackra gen` now writes a `migrations` section to its `stackra.manifest.json`: each compiled migration's id and the SHA-256 of what it compiled to, in apply order. From then on gen refuses a locked migration that compiles to other SQL (`migration_locked_changed`), one that is gone (`migration_locked_missing`), one that an unlocked migration would run before (`migration_lock_gap`) and a malformed section (`migration_lock_malformed`). The locked migrations keep their place at the head of the order, so a new migration, a new package's included, runs after them; `stackra db diff` reads the same lock.
  
  `compileMigration` takes `frozen: true` for a locked migration: an authoring rule that only checks how it is written (every column states its nullability and has a comment) comes back in `warnings` instead of throwing, which gen reports as a `migration_rule_frozen` warning, and the SQL must still hash as locked. Safety rules still refuse. A migration the lock does not name stays editable and meets every rule.
  
  Upgrading: run `stackra gen` in each service with migrations and commit its `stackra.manifest.json`; until then `stackra gen --check` reports the manifest as stale. To change a locked migration that no environment has applied, remove its entry from `migrations` by hand and run `stackra gen` again. A package's own migrations are checked but not locked; the services that host the package lock them.
- d366d23: A 0.33 app can now take its applied migrations into the migration lock on its first 0.34 run (STA-2877).
  0.33 wrote no lock, so gen refused an applied migration that holds a statement 0.34 classes `banned` (a backfill, an
  index built without `CONCURRENTLY`, a lock or a table rewrite) or that fails an authoring rule 0.34 added, and it
  wrote no lock while it refused. Run `stackra gen --adopt-existing-migrations` once, in the service or at the
  workspace root, while a service's `stackra.manifest.json` has no `migrations` section. Gen takes the service's own
  migrations on disk as already applied: they compile frozen, their statements are released, and the lock it writes
  names every one of them. An entry that holds a banned statement, or that meets a newer authoring rule only frozen,
  carries `"grandfathered": true` in the lock, and the run warns about it (`migration_banned_adopted`,
  `migration_rule_frozen`). Review those warnings and commit `stackra.manifest.json` only when a database already
  applied those migrations. A migration a 0.33 database applied shipped in a commit, so in a git checkout an own
  migration git holds as uncommitted (untracked, or edited since `HEAD`) refuses the adoption
  (`migration_adopt_uncommitted`): adopt the committed history first, then add the new migration, which meets every 0.34
  check. Gen cannot see a database, so a committed migration no environment applied is still adopted; the
  `migration_banned_adopted` warning says so.
  
  The step is taken once. When a service already has a lock, the option changes nothing for it, so a migration added
  after the lock meets every check, and a grandfathered migration that is edited later is refused by its SHA-256
  (`migration_locked_changed`) like any locked one. A declared package's migrations are never adopted. In a workspace
  run, the `migration_banned_adopted` warning stays in the report when a later round reruns the service. Without the
  option, a `migration_banned` refusal of a committed own migration in a service with no lock, and a
  `migration_compile_failed` that a frozen compile would pass, now name `stackra gen --adopt-existing-migrations` in
  their fix. The option writes the first lock, so it is refused beside `--check` or `--manifests`. `LockedMigration`
  gains the optional `grandfathered` mark, and `migrationLockOf` accepts it only as `true`.
- d34db17: A service that declares `@stackra/iam` and `@stackra/scope` now gets the action pipeline's `AccessControl` in its
  generated wiring, bound to IAM's `iam` driver, so a signed-in call is decided by the policy decision point instead of
  failing with 500 "AccessControl is not bound". Its `PolicySource` defaults to the production `store` source (the
  snapshots the IAM service's events keep), never the memory one: a principal with no stored snapshot holds nothing, so a
  fresh service answers 403 until a grant reaches it. With `@stackra/database` declared, `PolicySnapshotStore` defaults
  to `postgres` (the hosted `iam.policy_snapshots` table) and a service that declares `@stackra/scope` binds `ScopeTree`
  to `postgres`. A service without `@stackra/scope` gets no `AccessControl` row, since IAM's driver reads the scope tree.
- 95dffae: A service that owns tenant rows (an own or hosted `BelongsToTenant` / `BelongsToTenantOrPlatform` model) or declares
  `@stackra/tenancy` now gets `CallIsolation` in its generated wiring (tenancy's `CallIsolationDriver`), so every
  pipeline call runs in the caller's isolation transaction with `app.tenant_id` set instead of being refused by the
  forced row-level policy. A service with an action that declares `@stackra/database` gets `UnitOfWork`
  (`DatabaseUnitOfWorkDriver`), so an action's writes commit. `TenancyCheck` (the fail-closed region guard) is bound
  only where a placement map other than the empty `memory` one is declared. The new staged check
  `call_isolation_missing` warns (and refuses under `STACKRA_GEN_STRICT=1`) when a service owns tenant rows but no
  declared package ships a `CallIsolation` driver.
- 75b7f43: Module seeds at boot in `dev`, and the tracing driver wired from configuration (loop 1 of 4 Dec, A7/V7 and A8).
  
  - A service with a database, `@stackra/app` and at least one seeder gets `#stackra/seeders` (the same list, in the same
    dependency order, as its seed entry) and a boot step that, only when the environment reader answers `dev`, imports
    it and calls `runDevSeeders` once the database, bus, inbox and workers are connected and before the relay starts
    (the state `stackra db seed` seeds in), then seeds the dev owner. The dev owner step moves there too. Boot's options gain
    `seed?: boolean` there, and the seed entry passes `seed: false`, so `stackra db seed` runs only what it is asked for.
    `test`, `preview`, `staging` and `production` never seed at boot.
  - A service that declares `@stackra/logger` and whose runway sets `config.logger.otlp.endpoint` in some environment
    gets `#stackra/tracing`: `withTracing(wiring)` binds the `Tracer` port to the logger's `otlp` driver (read from its
    manifest) and names the service after its manifest member, and the server entry hands `createApp` the wrapped
    wiring. The endpoint stays runway's, per environment; no host, URL or secret value is generated. An environment
    without a runway endpoint (`dev` by default) falls back to `OTEL_EXPORTER_OTLP_ENDPOINT` when it is a URL, and
    sends nothing without one (see the `@stackra/logger` changeset).
  
  Compatibility: regenerate (`stackra gen`). Services without seeders or without a runway collector get the same files
  as before.
- a1e3a6f: A service inside an existing Encore app (an `encore.app` in a folder between the member and the repository root, such
  as `services/encore.app`) is now that app's service: gen writes no member `encore.app` and needs no
  `providers.encore.app`, writes every Stackra member's `#` imports into a block of the app's tsconfig `paths` (Encore's
  parser reads only those), and treats `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` as committed, so
  `stackra gen --check` fails on a missing, changed or leftover file and on a drifted block. New findings:
  `host_app_tsconfig`, `service_app_nested`, `host_app_dependency_missing` (the app's package.json must declare the
  member's runtime dependencies, which Node resolves from the app folder) and the warning `runtime_output_ignored`
  (STA-2932).
- 4a9a528: BREAKING: gen's refusal and warning codes no longer name the service runtime's vendor, and neither do their messages
  (plan item A48). A script that matches a printed code must match the new name:
  
  | Before                           | From 0.34.0                     |
  | -------------------------------- | ------------------------------- |
  | `encore_actor_unresolved`        | `endpoint_actor_unresolved`     |
  | `encore_app_nested`              | `service_app_nested`            |
  | `encore_endpoints_invalid`       | `service_endpoints_invalid`     |
  | `encore_host_dependency_missing` | `host_app_dependency_missing`   |
  | `encore_host_tsconfig`           | `host_app_tsconfig`             |
  | `encore_name_collision`          | `runtime_name_collision`        |
  | `encore_name_invalid`            | `runtime_name_invalid`          |
  | `encore_name_unknown`            | `runtime_name_unknown`          |
  | `encore_output_ignored`          | `runtime_output_ignored`        |
  | `encore_typed_query_shape`       | `typed_endpoint_query_shape`    |
  | `encore_typed_reserved_field`    | `typed_endpoint_reserved_field` |
  | `encore_typed_shape`             | `typed_endpoint_shape`          |
  | `encore_typed_stream`            | `typed_endpoint_stream`         |
  | `encore_typed_tsconfig_path`     | `typed_endpoint_tsconfig_path`  |
  
  Nothing in core matches the old codes, so no alias is kept. The `generated_folder_authored_file` warning's fix no
  longer prints the generated folder's name, and `stackra build` in a service says the service runtime builds it at
  deploy. Config keys a person writes (`encore.endpoints`, `encore.cluster`, …) and file names keep their spelling.
- a1e3a6f: Every CronJob a service emits is now named after the member: the stored schedules' minute tick is
  `<member>-scheduler-schedules` (`schedulesCronJobId`, exported), no longer `scheduler-schedules`, and each cron action's
  is `<member>-<cronJobId(key)>` (`memberCronJobId`, exported). A CronJob id is unique across an Encore app, and two
  Stackra services of one app declared the same tick, or the same cron action when both hosted one package. A deployed
  service gets the renamed CronJobs on its next deploy; Encore drops the old ones.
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
- e4c3068: **Breaking: a data class now sets eight effects, and gen checks every field against its class.** Every `@stackra/*` package shares one fixed 0.x version, so this ships as a minor bump, but it **breaks a product that declares its own `DataClass` or holds a `health` field** until it adopts it (ADR 0540):
  
  1. **Give every `DataClass({ ... })` the four keeping effects**: `encrypt` (`FieldEncryption`), `erasure` (`SubjectErasure`), `retention` (`RetentionBound`) and `mask` (`MaskMethod`), all exported by `@stackra/model`. A class without them fails to type-check and `DataClass` throws a `RangeError` when it loads.
  2. **Seal and bound every `health` field.** A `@Classified(DataClassification.Health)` field must be named by its model's `HasEncryptedFields`, and the model must declare `Retention({ keep, basis, policy })`.
  3. **Fix what gen now names in `PersonalData` declarations** (see Breaking).
  
  ### Breaking
  
  - `DataClassOptions` requires `encrypt`, `erasure`, `retention` and `mask`; `DataClass` refuses a missing or unknown code.
  - Gen (full pass) refuses `classified_field_not_encrypted` and `classified_field_not_subject_sealed` (a field whose class rests `sealed` or `subject_sealed` and `HasEncryptedFields` does not give it), `data_class_effects_missing`, `data_class_looser_than_classified` (a `@Classify` class looser than the `@Classified` class on the same field) and `classified_model_without_retention`.
  - Gen now reads `PersonalData` declarations (kind `personal_data`, file `<model>.personal-data.ts`) of the member's own models and refuses `personal_data_field_unknown`, `personal_data_credential_field`, `personal_data_looser_than_class`, `personal_data_shred_unsealed` (the build-time form of the erasure's own refusal) `personal_data_anonymise_not_nullable` (erasure writes null, so the field must be `| null`) and `personal_data_no_fields` (a declaration that lists no fields, or an empty list, and whose model's classes derive none would erase nothing while the receipt reports the subject erased).
  - `EraseSubjectWorkflow` refuses to erase anything while a declared method is weaker than its field's data class, or while a registered declaration resolves to no field.
  
  **What changed.**
  
  - **One table** (`@stackra/contracts`): `DATA_CLASSIFICATION_EFFECTS` gives each `DataClassification` code its eight effects (`DataClassEffects`); `DATA_CLASS_EFFECT_RANKS` orders each effect's codes; `loosenedEffects` and `strictestEffects` compare two classes. `personal`, `financial`, `pseudonymous` and `regulated` rest in clear and anonymise; `health` rests sealed, needs `Retention` and masks to null; `credential` rests sealed, is never exported and stays out of a subject's erasure.
  - **One field class** (`@stackra/model`): `builtInDataClass(code)` is the table's row as a data class; `fieldDataClasses(Model)` gives each classified field its one class (the stricter of `@Classify` and `@Classified` per effect); `maskOf(Model)` gives each field's mask method for a masked copy. `PrivilegedDataClass` keeps its fields out of erasure and masked copies; `CredentialDataClass` equals the table's `credential` row.
  - **`PersonalData` derived** (`@stackra/privacy`): `PersonalData({ model, subject })` may leave `fields` out; `personalDataDeclarations` then takes every classified field whose class erases, with its method. A `@Classify(CredentialDataClass)` field is dropped like a `@Classified` credential. `looserErasureFields` names a declared method weaker than its field's class.
  - **Built-in classes by package** (`@stackra/contracts`, gen): `BUILT_IN_DATA_CLASSES` holds the key and effects of `CredentialDataClass` and `PrivilegedDataClass`; gen recognises a `@Classify` argument that resolves to one of them in the `@stackra/model` package and reads its effects there, so a product's `@Classify(CredentialDataClass)` field is checked like a `@Classified` credential (ADR 0540 decision 7).
  - **Gen** reads a field's class with `fieldDataClassOf`; `encrypted_field_unclassified` still requires `@Classified` on every encrypted field, also one with a `@Classify` class, because the log redaction and the exports read only `@Classified`.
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
- 3c789d1: A query may now read with `POST` when its input travels as a body (a preview, a quote, a report run): `Query({ endpoint: { method: HttpMethod.Post, path } })` is accepted, and gen's `checkEndpoints` no longer refuses it as `endpoint_method_mismatch` (STA-2942, ADR 0294 amendment of 2026-11-30). It stays a query: it runs read-only with no Idempotency-Key claim, its MCP tool keeps the read-only hints, and gen writes its client as a `remoteQuery`, so `useQuery` caches it by its key and input and refetches it when invalidated, where it used to have to be an action read through a mutation. A query on `PUT`, `PATCH` or `DELETE`, and an action on `GET`, are still refused. `HttpMethod`'s docs say so.
- a47d56a: Replica reads by declaration, set by configuration, with a lag guard (STA-1464). A query may declare `maxLag` (`"2s"`), the most replica lag it tolerates. The `ReplicaReads` port gains `reads(query)`, which places a query on the primary or a replica (it defaults to the query's `reads`), and `onReplica` now receives the replica visit (key, area, declaration, `maxLag`, writer, time and the carried last write); the pipeline asks only for a query, never an action. `DatabaseConfig.replicaReads` (`maxLag` 5 seconds, `probeEvery` 1 second, `queries` and `areas` overrides) places queries by key or API area without a code change. `Database.onReplica(work, { maxLag, after })` measures the replica it is about to use and runs `work` on the primary when it lags more than `maxLag` or has not replayed the caller's last write; a replica counts as caught up only once it has replayed through the primary's WAL position (read just before), never through the WAL it received itself, so a standby whose WAL receiver stopped is judged by its growing lag; `DatabaseReplicaReadsDriver` always demands the query's `maxLag` (else the configured one). gen writes a query's `maxLag` into the manifest, wires `ReplicaReads` for a service that declares `@stackra/database` and has a query, and the boot passes `replicaReads.probeEvery` to `connect` as `replicaProbe`.
- b21afe3: BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading.
  
  Gen and the CLI no longer read anything from that block. A service's `encore.app` is always written with an empty id,
  so the service runtime runs locally with no hosted link and keeps its own local identity in its gitignored `.encore/`
  folder, which gen never touches. A root runway that still carries the block, empty or filled, is refused with one
  error and one text, `runway_engine_block_removed` (`ENGINE_BLOCK_REMOVED` of `@stackra/runway`, which gen's
  `RUNWAY_ENGINE_BLOCK_REMOVED` repeats word for word): by gen once for the workspace, by `stackra validate
  --repository` through the runway parser, and by the `stackra dev` pre-flight (the doctor row `root runway current`).
  The refusal `service_app_missing` (`encore_app_missing` before 0.34.0) is gone with the block (plan item V13).
  
  The release providers no longer read an app id from the root runway either: the engine-cloud provider is built only
  when the job's environment configures the app id (`STACKRA_RUNWAY_ENCORE_APP`); a target naming that destination
  without it is refused, as any destination no provider serves.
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

- 71ef0f0: An app's wiring lists only the drivers its runtimes load (STA-2830). A web console that used the generated clients
  failed to boot: `ClientSession` had two candidates, the browser session and the service driver from
  `@stackra/app/server`, and no config picked one. An app now drops every candidate from a `/server`, `/node` or
  `/worker` entry, a `/native` one unless it has an iOS or Android target and a `/desktop` one unless it has the desktop
  target, as a service already drops client entries. A port left with one candidate needs no selector, and a port left
  with none (`SignInBrowser` on the web) is left out.
- 5ef9f71: `@stackra/console` gains shared option sets: a class extending `OptionSet` declares `@Option` fields once, and each
  command that takes them writes `@Options(SomeOptionSet) flags = new SomeOptionSet();`. The command keeps its own name,
  its help lists each shared flag once, a run fills the set instance on the field, and a flag the set shares with another
  option of the command is a `ConsoleDeclarationError`. `CommandField` gains an optional `set` (the command field holding
  the set). The new kind `option_set` (`<name>.option-set.ts`, `<Name>OptionSet`) joins the field-carrying kinds of
  `@stackra/validation`, gen's kind tables and the coding standard's `base-matches-suffix` table (STA-2924).
- 49900b1: The contract test tier of ADR 0182 (STA-2837). `@stackra/vitest-config/contract` exports `contractTier` and
  `CONTRACT_TESTS`, and the service and library presets leave `CONTRACT_TESTS` out of their unit, react and native
  projects; gen writes `.stackra/vitest.contract.config.ts` for a member with a `.contract.test.ts`, and
  `stackra test --tier contract` runs it (`turbo run test:contract` at the root). `stackra contract [--base <ref>]` runs
  `oasdiff breaking` on every member's OpenAPI projection (a deleted member's every operation is a break) of its `stackra.manifest.json` against the merge base with
  `origin/main`, inlining mounted packages' shapes, and fails on each error-level break that
  `tools/contract/accepted-breaks.yaml` does not excuse. Install the binary with `mise install github:oasdiff/oasdiff@1.40.0`.
- 4534fd4: A generated Fumadocs site meets WCAG AA contrast and names its language switch by what it shows. `app/app.css`
  darkens the light-mode muted text (`--color-fd-muted-foreground`, 45.1% to 38%: 5.4:1 or better on every light
  background) and replaces the github-light and github-dark code token colours that fall under 4.5:1 on the code block
  background with the nearest GitHub shade that passes. On a multi-language site the language switch's accessible name
  starts with the language it shows (`English — choose a language`, `العربية — اختر اللغة`), so its visible text is part
  of its name (WCAG 2.5.3).
- 512397e: A Stackra service under `encore run` no longer crashes on a request with a body. The generated HTTP adapter turned
  Encore's raw request into a web stream with `Readable.toWeb`, whose end-of-stream cleanup calls
  `req.req.removeListener`; Encore keeps its native request, which is no emitter, in `req`, so every POST, PUT or
  PATCH threw "stream.req.removeListener is not a function". `@stackra/app/server` now exports `nodeBodyStream`, which
  reads the body through plain listeners with backpressure (the cap stays `HttpConfig.maxBodyBytes`), and the adapter
  uses it (STA-2794).
- 06887f6: Gen's leftover cleanup in a member of an existing app checks every entry with `lstat`: a link (to a file, to a
  folder, or broken) or any other non-regular entry is kept and named in the `generated_folder_authored_file`
  warning, never followed, read or a crash. A leftover counts as gen's only when one of its first three lines is a
  comment that opens with gen's notice, and only its first 2 KB are read; a file that merely quotes the notice is kept.
  Gen's source scan (i18n references, anchors) skips a broken link or a link to a folder instead of crashing.
- 5b0b24d: Gen deletes only what it wrote (plan item V2). In a member of an existing app, a leftover file in `stackra-encore/` is
  deleted only when its header carries gen's notice; any other file there is kept and named in the new warning
  `generated_folder_authored_file`. A member-root `encore.app` is deleted only when its shape is the one gen writes.
  The service runtime's local identity folder (`.encore/`) is never touched, so its local id and dev database survive
  every gen run.
- 8388849: Generated Fumadocs docs sites: the 404 page now hydrates as itself. It is rendered by the page route for `/404` (no
  route of its own), so at an unknown path, where the Worker serves `404.html`, the client matches the same route and
  reuses its prerendered data instead of replacing the page with the "Something went wrong" error screen (React error
  #418) and losing its `<title>`. A multi-language site keeps the 404 page in its default locale at every path. The
  Arabic interface strings in `DOCS_LOCALE_UI` are keyed as Fumadocs 16 looks them up (`Search(search trigger)`,
  `On this page(table of contents)`, …), so Arabic pages show Arabic labels; the list now covers the search dialog,
  sidebar, theme and language switches, copy buttons, image viewer, page actions and type table.
- a1e3a6f: The Encore copy of a migration lets a create-if-missing role block pass on `unique_violation` too: Encore migrates an
  app's databases at once, and two of them creating `stackra_system_access` together failed one with SQLSTATE 23505.
  `.stackra/migrations` and the migration lock do not change.
- 3c832da: The generated `stackra-encore/<member>/environment.ts` header now also names the refusal of `dev` or `test` declared on
  a platform that is no developer machine, which `@stackra/config` adds in this release. Comment only; the code it
  writes is unchanged.
- bea5ceb: `GEN_REACHED_PORTS` now names `WorkflowRunner`, which the action pipeline reaches for a service that declares a
  workflow. A dependency imported only through its `./contracts` entry that drives the workflow runner stays fully
  hosted, so its driver table is written instead of being demoted.
- 77ab175: Gen refuses `service_side_effects_dropped` when a member it writes Encore files for (`stackra-encore/<member>/`) declares
  `"sideEffects": false` in package.json: that flag lets Encore's bundler drop the generated files' `import "./database"`,
  so the service booted with "no database url was provided". The fix it names is to delete the field (STA-2794).
- 6ce0a8c: `client_event_unsubscribed` now refuses under `STACKRA_GEN_STRICT=1`. It fires for a listener of a contract-only producer's event that the producer's contract subscribes in no environment. Without strict it still warns, and gen writes.
  
  A listener the producer never delivers to is a silent bug: Tamo's erasure delivery went quiet for weeks while this was only a warning. **On your bump:** a strict run fails until the producer's `runway.yaml` lists the member under `events.subscribers` and you bump its contract.
- 8a465a8: The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
  changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
  and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.
  
  `@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
  `stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
  keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
  defaults (the `figentra` profile and all four regions).
- 5141b1e: `OtlpConfig` falls back to the standard OpenTelemetry `OTEL_EXPORTER_OTLP_ENDPOINT` variable when runway sets no
  `config.logger.otlp.endpoint` (loop 1 of 4 Dec, A8, question 3).
  
  - The variable sets the new `fallbackEndpoint` field, and the drivers pick the collector from both. A runway
    `endpoint` always wins. With neither, the OTLP drivers send nothing, as before. No other OpenTelemetry variable is
    read: the collector's headers stay a secret by name.
  - The variable is ambient: a value that is not a URL is ignored with one warning naming the variable (never its
    value), and boot goes on. A malformed runway `endpoint` still fails boot.
  - The variable is not a secret: gen lists it as a `public` row of the logger's manifest `env` section
    (`AMBIENT_ENV_NAMES`), so `runway secrets sync` never asks a service hosting the logger for it. Gen's
    `#stackra/tracing` header names it, read from that row, as the fallback of an environment without a runway endpoint.
  
  Compatibility: a process that already sets `OTEL_EXPORTER_OTLP_ENDPOINT` to a URL and has no runway endpoint now sends
  to that collector. Regenerate (`stackra gen`): a service hosting the logger gains the public row in its manifest.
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
- 9636a29: A member's `vitest.config.ts` now loads before `stackra gen` has run. The new `@stackra/vitest-config/generated` entry
  exports `loadGeneratedConfig(url)`: it returns gen's `.stackra/vitest.config.ts` when it exists, and otherwise the
  decorators preset rooted at the member with the unit tier and no generated setup, with one warning that names
  `pnpm gen`. Every authored member config in this repository uses it instead of a static
  `import generated from "./.stackra/vitest.config"`, which failed on a fresh clone and in the VS Code Vitest extension.
  
  `stackra gen` keeps an authored root `vitest.config.ts` written this way, and its `shim_authored` refusal for Vitest
  now names `loadGeneratedConfig` in its fix.
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
  - @stackra/contracts@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/support@0.34.0
  - @stackra/money@0.34.0

## 0.33.1

### Patch Changes

- d60f9d5: A service's Encore app resolves its `#` imports, and its typecheck no longer resolves a compiled workspace package's
  `#` imports into the service. Encore honours only the first `./` target of a tsconfig `paths` key, so
  `stackra encore:prepare` writes, and `stackra validate --repository` expects, each package.json `imports` key with its
  first target only (`pathsOfImports`). And because tsc applies `paths` to every package a service compiles, gen writes
  the service's `.stackra/tsconfig.typecheck.json` (its tsconfig without `paths`), and `stackra typecheck` runs on it in a
  service. After upgrading, run `stackra encore:prepare` in each service and regenerate (ADR 0091, rule 4 as corrected
  2026-11-10).
- e885a38: An app's generated `#stackra/i18n` catalogue loaders load in the browser again. gen wrote each loader with
  `{ with: { type: "json" } }`, and Vite serves the JSON as a JavaScript module, so the browser refused every catalogue
  ("Expected a JSON module script"). An app's loaders now import the JSON plainly and let its bundler (Vite, Metro) load
  it; services, packages and Workers keep the attribute, which Node and esbuild need. Regenerate (`stackra gen`).
- e885a38: A service's generated Encore services move out of the `.stackra` dot folder, so Encore finds them: it skips dot
  folders when it discovers services, and an Encore build of `.stackra/encore/<svc>/` had no services at all.
  
  - `stackra gen` writes them into `stackra-encore/<svc>/` at the member root, beside `encore.app`; `@stackra/gen`
    exports the folder name as `ENCORE_SERVICES_DIR`. The runtime entry and gen output stay in `.stackra/`, and the
    generated files import them from there.
  - `stackra dev` runs `encore run` in the member root.
  - Runway's Encore Cloud deploy tree carries `stackra-encore/` and reads `encore.app` from the member root.
  
  Add `stackra-encore/` to your repository's `.gitignore`, then regenerate (`stackra gen`). The old
  `.stackra/encore/` can be deleted; Encore never discovers it.
- e885a38: A service's Encore app applies its migrations. Encore's runner runs every migration file in one transaction, so the
  online index builds of `@stackra/database` migration 0006 (`create index concurrently`, which every service declares)
  failed with SQLSTATE 25001 and no service started under `encore run`. The copy gen writes to the Encore service's
  `migrations/` folder now builds each online step in its plain form; `.stackra/migrations`, which `stackra db migrate`
  applies in production, keeps the online form (ADR 0159, amendment of 2026-11-10). Regenerate (`stackra gen`).
- e885a38: A service's generated Encore topic files pass Encore's parser. Regenerate (`stackra gen`) to pick it up.
  
  - `events.ts` and `queues.ts` registered each Pub/Sub topic with `registerBrokerTopics` by passing the topic itself,
    which Encore refuses ("invalid topic usage"). Each topic is now registered as a publisher ref,
    `topic.ref<Publisher<BrokerMessage>>()`, the form Encore allows.
  - The topics and subscriptions named `BrokerMessage` from `@stackra/queue/contracts`, which Encore cannot resolve
    through the package's dist. gen now writes `.stackra/encore/<member>/broker-message.ts` with the same shape, and the
    generated files import it from there.
  
  Topic names, subscriptions, message bodies and the broker's behaviour are unchanged.
- e885a38: A service with encrypted fields (a `HasEncryptedFields` model, its own or a declared package's) boots. Its generated
  boot seals them with `FieldCipher`, but the cipher's one implementation, `AesGcmFieldCipherDriver` in
  `@stackra/contracts`, is a plain class no manifest lists as a driver, so nothing bound it ("No driver is bound to
  FieldCipher"). The generated wiring now binds `FieldCipher` to it over `KeyProvider`, and links the `KeyProvider`
  drivers of a declared package (`@stackra/tenancy`: `ephemeral` by default, `kms` in production). Regenerate
  (`stackra gen`); a service with encrypted fields declares `@stackra/tenancy`.
- e885a38: A service's generated wiring binds the services its generated boot resolves. For a service that declares
  `@stackra/outbox`, boot gets `OutboxWriterService`, `OutboxRelayService`, `InboxService` and `EventBus` from the
  container (and `SegmentService`, `AutomationService` or `QueueWorkerService` for segments, workflow or queue), but
  nothing injected them, so the wiring had no row and boot stopped at "Nothing binds OutboxWriterService". Each is now
  bound with its dependencies from its package's manifest. Regenerate (`stackra gen`).
- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/money@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Minor Changes

- 0a57fb3: Gen builds a Fumadocs site from a docs member too: a member whose package.json has `"stackra": { "kind": "docs" }`, with its pages under `content/`, its navigation in each folder's `meta.json` and its settings in `docs.yaml`, described by the new `@stackra/gen/schema/docs.json`. A docs app with `src/config/docs.config.ts` builds exactly as before.
- 2e3e323: A connector package's manifest lists its `WebhookEvent` classes in `webhookEvents` (class, entry, Integration and
  Connection), and a hosting service registers them from it, so the service names no provider. Gen refuses a hosted
  event that is half paired (`webhook_event_unpaired`) or routed twice (`webhook_route_duplicate`), and an own event
  typed against a hosted Integration now carries that Integration's Connection, so its connection URL routes.
- 54aa1e7: Gen reads a `stream: true` action's `Promise<ReadableStream<Chunk>>` output (no output shape), marks the manifest entry `stream: true`, and projects its 200 response as `text/event-stream` in `openapi.json`. A `stream` option and a stream output that disagree fail with `stream_output_mismatch`.
- 41a5ff0: A package with a `src/**/__tests__/<name>.e2e.page.tsx` now gets `.stackra/e2e/` (`index.html`, `main.tsx`, `vite.config.ts`: a small Vite app that renders the page named by the URL path) and `.stackra/playwright.e2e.config.ts`, both built on `@stackra/testing/e2e`. An app, a service or a package with no e2e page gets none of them.

### Patch Changes

- 6186329: A service's tsconfig no longer needs `baseUrl` for Encore. TypeScript 7 removed `baseUrl` (TS5102), so the rule from 0.30.0 broke typecheck in a TS 7 repository (INVOICING).
  
  - **The service check:** it now requires only `compilerOptions.paths` equal to package.json `imports`, which resolve from the tsconfig's folder. It refuses a `baseUrl`.
  - **`stackra encore:prepare`:**
    - it removes an existing `baseUrl`;
    - it writes package.json and tsconfig.json with gen's `formatJson`, now exported from `@stackra/gen`, in the repository formatter's layout, so the format check passes after it.
  
  Bump step: run `stackra encore:prepare` in each service, or delete `"baseUrl": "."` from its tsconfig.
  
  `stackra encore:prepare` also keeps a tsconfig's file contract written inside the braces (NOTIFY's services). Before, it kept only the `//` lines above the object, so the contract was dropped and the format check failed. `encore.dev` stays the literal catalog version (ADR 0091 rule 3): Encore rewrites `catalog:` to `^<version>`, which breaks the frozen install.
- 93d63bb: An action or query whose actors include `ActorKind.ApiClient` (`api_client`) now gets an endpoint, derived or written. An API-key caller such as a tenant's servers reaches the service like a user. Before, a `public` action whose only external actor was `api_client` got no route, and strict gen refused it with `public_without_endpoint`, even with an explicit `endpoint` (BILLING-B, `meters.usage_event.record_batch@1`). An action for services alone still gets none.
- 3c47a3a: A package's `src/node/entities.gen.ts` is stable under gen. Gen counted any `[OptionalProps]` under `src/` as one the
  member wrote beside its model, and so read its own last augmentation in `entities.gen.ts` as authored: it wrote none
  (`optional: []`), and the next run wrote it back. The committed file flipped on every run, and the gate's "Committed
  manifests match gen" passed or failed by which version was there before (stackra#1030 to #1032, `TenantDataKey`).
  Gen now ignores its own entities file in that check; a member's own `[OptionalProps]` still wins (STA-1750).
- 93d63bb: A consumed service's lang namespace that its own contract package also ships (`<service package>-contract`, declared) is taken once, from the contract. It no longer fails gen with `i18n_namespace_clash`.
  
  PAY hit this as soon as payments declared `@stackra/i18n`. The namespaces were consent (compliance-privacy), delivery and inbox (notify), and domains, entities and memberships (tenancy): each was read from both the declared contract and the consumed service's own `assets/lang`.
  
  A namespace shipped by two unrelated packages still clashes.
- 4bf092e: A webhook event typed by an integration `import type`d from a hosted package's entry is now registered with that integration. For example: `WebhookEvent<QuiqupIntegration>`, with `QuiqupIntegration` from `@figentra/ship-connector-quiqup/node`.
  
  Before this, the reader could not resolve the package's types and named the partner `unknown`. `registrations.ts` then imported `unknown` and registered `integration: undefined`, so no route or signature check was tied to the event. Nothing typechecks `.stackra/gen`, so it broke only at runtime: Ship's carriers and Pay's Stripe.
  
  - The reader now takes the name from the import itself, using the exported name for an aliased import.
  - gen refuses a partner it still cannot name, with `partner_unresolved`.
  - The registrations emitter never imports `unknown`.
- 93d63bb: `endpoint_area_mismatch` now accepts a public call under RFC 8615's `/.well-known/`. A well-known path is a convention across hosts, not an area route. Checkout's `GET /.well-known/stackra/frame-ancestors`, the edge's frame-ancestors callback, was refused before.
  
  Only the public area gets this. A call in any other area under `/.well-known/` is still refused, and the method, collision and version checks apply as before.
- 93d63bb: Tests on `useDrivers("memory")` no longer need per-test overrides for two fail-closed ports and for seeders' services (os#256).
  
  - **`@stackra/actions/testing`:** the testing plugin now offers a memory `RateLimitStore` (`MemoryRateLimitStoreDriver`) and a memory `JobDispatcher`. The new `MemoryJobDispatcherDriver` keeps every queued job in `jobs` and runs none.
    - Production still fails closed: these bind only in a testing module, and only when the test picks "memory".
    - `ApprovalGate` is left out on purpose. An action that declares `approval` fails closed without a real gate and its binding store (ADR 0509), so a test that runs one binds `MemoryApprovalGateDriver.of(...)` and `MemoryApprovalBindingStoreDriver` itself.
  - **gen:** a service that only a seeder injects is now wired. Example: a minimal seeder's `SettingsPackService`. Before, `.seed(XMinimalSeeder)` failed with "Nothing binds SettingsPackService".
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/money@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- 597e3e8: A generated docs site titles its home page (`index.mdx`, or a language's `index.<lang>.mdx`) by the page's own
  words alone, not followed by the site name it already names ("Figentra Geo · Figentra Geo"). The build now also fails
  when a prerendered title repeats a part.
- @stackra/errors@0.32.0
  - @stackra/money@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/support@0.32.0

## 0.31.0

### Patch Changes

- 73ea174: A model whose last word is already plural keeps it in its derived table name and resource path. `OpeningHours` is now `opening_hours`, no longer `opening_hourses`. The same goes for `news`, `series`, `settings`, `analytics`, `species`, `preferences` and the rest of `INVARIANT_PLURALS`. Regular nouns that end in `s` (`address`, `class`, `bus`) still take `es`.
- 137a7f9: Every automation run a trigger or a schedule starts is now checked against the new `AutomationQuota` port, which `AutomationService` injects, so a host that runs automations must select a driver. Over the quota, the run is skipped and `AutomationRunSkipped` (`quota_exceeded`) is recorded; that is not a failure. A quota that cannot be read starts nothing and records `quota_unavailable` (fail closed); `triggered` never throws for a quota. `AutomationService.triggered(block, startedBy)` takes an `AutomationStart`, kept on the skip. Gen's platform binding of `AutomationService` gains the port.
  
  Release order: this core release first; then Figentra Billing publishes its usage client package with the driver (`credits.quota.check@1` on `automation.runs`, called as the host member inside the automation's tenant); then os bumps and selects that driver in the same pull request. No host takes `UnlimitedAutomationQuotaDriver` as a stopgap: it is only for a host that sells no automation quota.
- @stackra/money@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/support@0.31.0

## 0.30.0

### Minor Changes

- 96b5241: **Route change for anonymous-only calls.** An action or query whose actors are exactly `[ActorKind.Anonymous]` (served
  with `auth: false`) now defaults to the `public` API area, in gen and at runtime, so its route is `/public/...` and it
  sits where no gate asks for a principal. A written `area` still wins, and a call with any other actor keeps the
  service's area or `app`. Gen's identity lock accepts the move under the call's own area, as for STA-340. What a product
  does on its bump: run `stackra gen` and commit the regenerated `stackra.manifest.json` and `openapi.json`.
- 04d04e4: API keys reach the action pipeline: `CallAuthenticator` verifies a bearer that is an API key with identity's
  `ApiKeyVerifierService` and answers its principal as an `api_client` actor with the key's call options
  (`KeyCallOptions`: credential, origin, sandbox for a test key); a forwarded user token beside a key is refused.
  `serveGuardedCall` reads `Origin` for it and hands the options to `execute`, and gen's adapters pass them to
  `ActionPipeline#execute`. Run `stackra gen` after upgrading.
- 0bf0a7f: Collaboration rooms are hosted with no hand wiring. A model declares `@Collaborative({ view, edit })`, and a service
  that declares `@stackra/collaboration` serves `collaboration.room.token@1` (the checked one-time room token: the record
  in the caller's tenant, its view permission, `LiveCollaborationEntitlement` for the scope, `mayEdit` from its edit
  permission), `collaboration.room.publish@1` and `RoomController`, the room's event stream at `REALTIME_ROOM_PATH`,
  through the package's new root `CollaborationModule`. `RoomMemberRole` (`collaboration.room_member`) grants the two L2 room
  permissions. A client binds `RoomTokens` to `ClientRoomTokensDriver` over its
  `DynamicClient`.
  
  `RoomGrant.recheckEdit` (realtime): the room asks the edit right again before relaying each `update`, so a permission
  revoked mid-session drops the member's next edit; `RoomMember.publish` returns a promise for such an update.
  
  Gen: a package manifest lists its raw controllers in `services` with their `path`; a host binds a hosted package's
  controllers, and its Encore `api.ts` serves a hosted package's actions, queries and controllers (the package needs an
  authored root module); `endpoint_collision` also counts raw controllers (own and hosted, any method, a trailing `/*`
  covering what is under it); the generated HTTP adapter streams answer bodies instead of buffering them.
- 5b064da: A service's Encore app root is the member root: gen writes `encore.app` at `services/<name>/encore.app` (gitignored) and no longer writes `.stackra/encore/encore.app` or `.stackra/encore/package.json`, so Encore resolves the member's `node_modules` and, with the tsconfig `paths` block, its `#` imports. The generated services stay in `.stackra/encore/<svc>/`. `encore_app_stray` now refuses only an `encore.app` at the repository root. Breaking: `emitEncorePackage` is removed.
- e1e1b5e: Gen refuses an Integration whose `webhooks` use a scheme other than Standard Webhooks (`hmac` or a regional gateway's)
  and name neither `eventId` nor `signature.idHeader`, with `webhook_event_id_undeclared`. Such an Integration keyed every
  inbound event by the id `""`, so the inbox kept only the first one. Name `eventId` (the payload `path` of the
  provider's event id, or `parts` of paths and headers) or a signature `idHeader`, or use `SignatureScheme.StandardWebhooks`.
- cd2496b: An anonymous caller keeps one visitor id across requests. `serveGuardedCall` resolves the visitor from a signed token
  (the `stackra-visitor` header, else the httpOnly `stackra_visitor` cookie) through `VisitorIdentityService`, and an
  answer to a new visitor, or one signed with the previous key, carries the token back. The token is an HMAC-SHA-256
  over the `anon_` id with the `STACKRA_VISITOR_SIGNING_KEY` secret (`STACKRA_VISITOR_SIGNING_KEY_PREVIOUS` is accepted
  for rotation). Until the secret is set, every anonymous call is a new visitor, as before. Gen's adapter fills the
  new `visitor` seam.
- d5a7d0a: **Breaking route change.** Every action and query route now sits under its API area. Gen prefixes each derived route with `/<area>`: the
  action's or query's `area`, else the service's own `defineService({ area })`, else `app` (`PUT
  /app/orders/:orderId/cancel`). Every manifest action entry records its `area`, so the committed manifests,
  `openapi.json` and the SDKs move to the prefixed paths.
  
  Gen also refuses, in its full pass (STA-340):
  
  - `endpoint_collision`: two calls on one method and path once parameter names are erased (`GET /app/orders/:orderId`
    and `GET /app/orders/:id`). Until now `openapi.json` silently kept only one of them.
  - `endpoint_versioned`: a `v<digits>` path segment (paths stay unversioned; API versions are dates).
  - `endpoint_area_mismatch`: an `endpoint: { method, path }` override outside its area's prefix.
  - `endpoint_method_mismatch`: a query not on `GET`, an action on `GET`, or a transition overridden away from `PUT`.
  - `job_without_system_actor`: a `job` without the `system` or `job` actor.
  - `cron_input_invalid`: a `job.cron.input` property the input schema does not have, a required one it omits, or a
    value of another JSON type.
  - `intent_phrases_missing`: `intent: true` without a non-empty `actions.<key>.intents` list in a base-language
    catalogue.
  
  The routes outside their area move under it: loyalty-kit's five overrides to `/app/loyalty/...`, the award
  verification to `GET /public/awards/verify`, `CONSENT_SNAPSHOT_PATH` to `/public/consent/snapshots`,
  `ANALYTICS_INGEST_PATH` to `/public/analytics/batches`, `DEVICE_ORDER.acknowledgedPath` to
  `/app/devices/acknowledged` and `CLIENT_RESULT_ACTION.path` to `/app/runs/:runId/client-result`. The committed
  `stackra.manifest.json` of every package with a route (access-log, collaboration, data-maintenance, devices, identity,
  media, privacy, segments, tenancy, webhooks and the packages above) records each entry's `area` and its prefixed path.
  
  The identity lock accepts this move once: an endpoint whose new route is exactly `/<its own area>` plus the locked
  path, with the same method, keeps its identity without `@Renamed`. A move to another area, a method change, or a route
  that already started with an area moving again is still refused with `identity_changed`.
  
  What a product does on its bump: run `stackra gen` and commit the regenerated `stackra.manifest.json` and
  `openapi.json` of each member. Nothing else; no `@Renamed`. Clients regenerate from the new manifests, so a caller
  pinned to an old path (none before launch) would need the prefixed one.
- 15dba8d: The tenancy contract step's two checks are now errors (ADR 0239):
  
  - `assertRowSecurity`: a table without the owner column that no platform list names is a gap, by default. It no longer
    reads `STACKRA_GEN_STRICT`; only the audit's own tests pass `strict: false` to read such tables back as warnings with
    their group. A service's generated isolation test therefore fails on one.
  - gen's `model_tenancy_missing` (and `model_tenancy_migration_missing`) are errors for a package's models, as they
    already were for a service running `@stackra/tenancy`.
  
  Before taking this version, a product must have zero such tables and models: list a table that holds no tenant data
  with `t.platformTable(reason)` (or `t.reviewedPolicy(reason, policies)`), give a tenant table its owner column, and
  mark each model `BelongsToTenant`, `BelongsToTenantOrPlatform` or `Model.global`. Core itself has none.

### Patch Changes

- 7d60f82: `EdgeHeaderGuard` is bound in every generated service and checks edge traffic only. A request that carries any edge
  header must verify (fail closed); a request with none is not edge traffic and goes on to authentication or its
  endpoint's own signature check, so service calls, cross-app deliveries and webhooks keep working. `publicPaths` is
  removed from the guard. New `EdgeConfig` (`app.edge`) chooses the drivers: `keys` is `memory` or `env`, which reads the
  `STACKRA_EDGE_SIGNING_KEYS` secret (newest first, comma-separated); `nonces` is `memory`, so a replay is refused per
  instance until a shared nonce store ships.
- 418e195: The generated Encore adapter passes the call headers to the action pipeline (`requestCallOptions(request)`): a client's `Idempotency-Key` and `Stackra-Consent` were dropped before.
- e1e95d1: A service a member depends on (for its contract) ships its lang catalogues as that service's, so a namespace both share moves under the service's name (`I18n.payments.plans`) instead of refusing with `i18n_namespace_clash`; the member keeps the bare namespace.
- dab9009: The gen golden fixtures commit the seed entry (`.stackra/entry/seed.ts`) that gen writes for the `service` fixture's shop
  and the overlay fixtures built on it, since that shop has a seeder and a factory (STA-2061). Tests only; gen's output is
  unchanged.
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/money@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Minor Changes

- 3361957: An action whose actors are exactly `[ActorKind.Anonymous]` may declare `credentials: "ignore"`, for a public page whose visitors may also be signed in elsewhere. The pipeline then runs a signed-in caller's call as a fresh anonymous actor and drops what the credential gave, and `serveGuardedCall` never verifies or holds that credential, so no user token is forwarded. Without the option such an action still refuses a signed-in caller. `Action({...})` throws, and gen refuses `credentials_ignore_not_anonymous`, when the actors are anything else. Limit: a host's optional `BearerTokenGuard` runs before the adapter, so it can still refuse an expired or invalid token on such an action; a host that serves these actions should let them pass that guard.
- 1b727b9: Settings fields are never dropped: gen refuses a field no setting type holds with `settings_unsupported_type`, and writes an enum or driver name as a `choice` key and a string or enum array as a `list` key (`SettingType.Choice`, `SettingType.List`, `SettingKeyInput.options`, and `readonly string[]` as a `SettingValue`). Gen derives the group key from the class name as the runtime does (`AccountSettings` is `Settings.account`), refuses `settings_scope_widened`, `settings_too_deep`, `settings_group_key_empty` and `settings_group_conflict`, and records every group and key in a `settings` section of `stackra.manifest.json`; a group or key rename needs `@Renamed`. An enum setting field is now `choice` with its `options`, not `string`, and a group whose key is not its module's carries the group in its label key. Regenerate with `stackra gen`.
- 45afd22: `Action` and `Query` take an `entitlement` option (one entitlement class or a list), and gen now gates calls by it
  (STA-2059, ADR 0215). The manifest lists a call in the `gates` of every entitlement it names, of a quota whose meter it
  feeds (`meter`, `per` on the quota entry; `meter` and `entitlements` on the action entry) and of a limit counting a
  model it creates, including an entitlement or model a hosted package ships. A name that resolves to nothing fails the
  build with `entitlement_unknown` or `entitlement_counts_unknown`.
- 25b99da: The seed entry (`.stackra/entry/seed.ts`) registers the service's factory pairs with `registerModelPartners`, so a
  demo seeder that uses a factory runs under `stackra db seed`. It also runs the seeders of the packages a service hosts,
  imported from each package's `./testing` entry, before the service's own, and lists every seeder in module-dependency
  order instead of file order (STA-2061).
  
  `stackra.manifest.json` gains two optional sections, `seeders` (key, module, profile, class, file, in module order) and
  `factories` (class, file, model), which a host reads from its dependencies. The committed manifests of
  `@stackra/loyalty-kit` and `@stackra/access-log` now carry them.

### Patch Changes

- f069f95: A consumed service's lang namespace that one of the member's own modules also has no longer clashes: it lives under
  the service's client name (`geography.rates`, keys `geography.rates::<path>`, loaded from the service's own
  `rates.json`), and the member's own namespace keeps its name. A package and the member claiming one namespace is still
  refused (`i18n_namespace_clash`).
- edc2781: The resource-table index check reads an `@Index` that leads with the scope column (`tenantId` or `scopeId`) as serving
  its next column too, since row-level security already narrows a scoped table to one scope; a filter or sort on that
  column is no longer refused as `filter_not_indexed` / `sort_not_indexed`.
- b26036e: Gen reads `@Setting({ scopes, lockable, approval })` field options again. `Setting` returns `FieldDecorator<unknown>`, which the facet reader did not recognise, so generated setting keys carried only their class scopes and no `approval` or `lockable`.
- 8ad5f87: In a memory-tier testing app, `ScopeTree` now reads the nodes `ScopeNodeService` writes. `MemoryScopeTreeDriver`
  gains `readFrom(load)`: until it is seeded, every read goes to the tree `load` resolves to. The new
  `SCOPE_TESTING_PLUGIN` (registered by `@stackra/scope/testing`) points an unseeded memory tree at the Database's
  `ScopeNode` rows through `PostgresScopeTreeDriver`, so `node`, `byPath` (with the node's `level`), `ancestors` and
  `descendants` see a node added through `ScopeNodeService`, as in production. A seeded tree (`fakeScopeTree`) keeps its
  own list. Gen's Vitest setup imports `@stackra/scope/testing` for a member on `@stackra/scope`.
- 75ec6eb: Gen loads extensions: `#stackra/registrations` calls `registerExtensions` with each extension on its point's slot and
  its order, and a service with an extension connects the slots at boot (`connectExtensions(container)`). Until now
  nothing called `registerExtensions`, so every extension point's slots ran no extension.
- @stackra/money@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- f0be8d8: A service that runs `@stackra/queue` now connects `QueueWorkerService` in its generated `boot`, so a job that a
  generated Encore subscription delivers, or that `queue:work` reserves, runs through the pipeline instead of throwing
  "QueueWorkerService is not connected" (STA-2046).
- 7a87018: `stackra gen` refuses (`port_unbound`) a class whose constructor takes a port that no driver binds in the member, instead of letting every container-built test fail with `UnresolvedPortError`.
- @stackra/money@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/support@0.28.0

## 0.27.0

### Patch Changes

- fb1ae38: A service that declares a workflow gets the `WorkflowRunner` driver table in its wiring (`pipelinePorts`), as
  STA-2573 did for the pipeline's other ports: the pipeline resolves the runner for `ctx.run` and `ctx.signal`, and no
  constructor injects it, so it was left unbound ("WorkflowRunner is not bound"). The generated Vitest setup also imports
  `@stackra/workflow/testing` for a member on `@stackra/workflow`, so a `useDrivers("memory")` test connects that runner.
- @stackra/money@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/support@0.27.0

## 0.26.0

### Patch Changes

- ec00fd8: A generated Encore app can now be checked and built. Gen writes `.stackra/encore/package.json` (private, ES modules)
  beside `encore.app`, since Encore reads the app root's `package.json` to start (`encore check` failed with "failed to
  read package.json"). It also copies the compiled migrations under the Encore service and declares
  `migrations: { path: "./migrations" }`, because Encore takes only a local relative migrations path in the object form.
- 081989b: A Connection that extends another Connection (`class RegionalConnection extends BaseConnection`) is now paired with
  the member's Integration of the same stem (`RegionalIntegration`), or inherits its base's integration when there is
  none. Its Integration gets its `connection` in the manifest and `registerConnections` registers the pair; before, the
  subclass had no partner and was skipped. Two same-stem Integrations in one member are `connection_partner_ambiguous`.
  An Integration's connection is the one named after it, so a subclass that only inherits never displaces it.
- b1603a7: Gen refuses every package a member's generated wiring needs through undeclared ones in one run, with the `package.json` lines to paste, instead of one layer per run.
- 5c0aafc: The generated Vitest setup imports `@stackra/actions/testing` for a member on `@stackra/actions`, so a `useDrivers("memory")` test that only queues work finds the memory `AccessControl`.
- 9b02a7c: A host binds the actions and queries of each package module it hosts, as it does that package's services: they are
  the module's surface, so a test or a client can call one by class (`run(EnrollMemberAction, …)`) without a host class
  injecting it. A published package's manifest lists its actions and queries in `services` with their constructor
  tokens, and the host wiring binds each one with them.
- @stackra/money@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/support@0.26.0

## 0.25.0

### Patch Changes

- 689c37b: A generated docs site serves its home page again. The routes had only a top-level splat, which React Router does not
  match for `/`, so the root `index.mdx` prerendered as the bare shell and every docs site showed a blank home page. An
  index route now serves it through the same page module. The generated `react-router.config.ts` also fails the build
  when a page listed in `app/site.json` prerenders without a `<title>`, so a page no route matches cannot ship blank.
- 8a8fa6f: Gen sees `ctx.run<Output>(XWorkflow, input)` as the action starting `XWorkflow`, as it does the untyped call, so an
  action may type the run's result and still pass `checkActionFirst`.
- @stackra/money@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/support@0.25.0

## 0.24.0

### Minor Changes

- 35959f6: An action or a query can name the data class it handles: `dataClass: DataClassification.Financial`, or a product's
  own `DataClass({ key })` class. Gen writes the key on the call's manifest entry (`dataClass`) and refuses a value it
  cannot read with `data_class_unknown`; the catalogue manifest schema names the field. Tamo's gateway uses it to keep a
  run in region by the most sensitive class among the tools it calls.
- b4c2501: A query may keep a permission above L1 when it says why: a `// reason: …` above or trailing its `permission`
  (or its `key`, for a derived permission) lets `query_above_l1` pass, and the manifest records it as `riskReason`.
  Without a reason the query is still refused. For deliberate floors that strict gen must not lower: an audit
  export, reads that return credentials, raw provider payloads, hashed personal data.
- 2df7162: The row-security audit learns the group (c) decisions (ADR 0239 amendment).
  
  `assertRowSecurity` now accepts a table that keeps its tenant in `scope_id`, when its one permissive policy is exactly
  the `equals` or `equalsOrUnset` policy `t.rowLevelSecurity` writes on the tenant setting. It then checks that table
  like any owned one, with the two-tenant probe on `scope_id`. A looser policy, such as one that adds `or true`, or a
  second permissive policy, is still refused. Core payments' three tables pass this way, with no migration.
  
  Migrations gain two declarations, each with a required one-line reason:
  
  - `t.platformTable(reason)`: no row of this table can ever belong to a tenant. Compiling refuses it on a table that
    also writes a scope id, an isolation scope id, a column filled from a setting, or a policy. The audit refuses it once
    the table holds the tenant column, a scope id or an isolation scope id.
  - `t.reviewedPolicy(reason, policies)`: the table's policies have a reviewed shape the audit cannot derive. The audit
    still requires row-level security enabled and forced, and every named policy present. Only the tenant-policy checks
    and the probe are left out.
  
  The compiled migration carries each declaration as a comment line. Gen's generated isolation test now passes its
  migrations folder to the audit (`migrationsDirectory`), which reads them.
  
  `PLATFORM_TABLES` gains the platform-list tables: `outbox.inbox`, `outbox.change_cursors`, `queue.job_batches`,
  `scheduler.watermarks`, `workflow.service_ack_sets`, `rules.condition_fields`, `database.seed_records` and
  `scope.scope_nodes`, each with its reason.
  
  New command `stackra row-security-declarations` lists every declaration with its reason. It and
  `stackra validate --repository` fail on a declaration that is not in the reviewed list
  `tools/scripts/row-security-declarations.yaml` with that reason.

### Patch Changes

- @stackra/money@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/support@0.24.0

## 0.23.0

### Minor Changes

- 7ff4969: Docs sites in more than one language. `DocsConfig.locales` lists the languages, with one default:
  
  - **Pages.** A page in another language sits beside its default page as `<page>.<code>.mdx` and is served under
    `/<code>/`. A page that isn't translated yet links to the default page in that language's navigation.
  - **Direction.** The page sets `lang` and `dir`, so an Arabic page renders right to left, sidebar included.
  - **Interface.** Each language gets its own interface strings, navigation labels and font. Arabic ships with its
    strings and IBM Plex Sans Arabic.
  - **Language switch.** The switch keeps the reader on the same page.
  - **Checks.** gen refuses a translation that has no default page and a page that sits in a language's folder. A page
    not yet translated is only a warning.
  - **No change by default.** With `locales` left empty (the default), a site is written byte for byte as before.
- 96374f4: An L3 or L4 action is no longer an agent tool by default. It becomes one only with `tool: true` and a `// reason:`
  line, and gen fails with `tool_reason_missing` without the reason. The manifest records the reason on the tool and,
  for a high-risk user action left off, a `toolOff` note. Owner security decision 2026-11-08.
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
- f790fa1: A service now gets its own token from ZITADEL by itself, and sends it on every call to another service.
  
  - `ZitadelServiceTokensDriver` (`zitadel`, in `@stackra/identity/node`) signs in as the service's own ZITADEL
    service account with the JWT profile. It reads the account's key file from the secret store, signs a short-lived
    assertion, and asks the issuer for a token for the receiving product's project. Each token is reused until shortly
    before it expires, and callers asking at the same moment share one request. The key and the tokens are never
    logged, never put in an error and never put in an event. If the issuer refuses, the error is
    `ServiceTokenRefusedError`. If it cannot be reached or is failing, the error is `ServiceTokenUnavailableError`.
  - A service that declares `@stackra/app`, `@stackra/clients` and `@stackra/identity` now uses the `service` client
    session and the `zitadel` token driver by default, so its generated clients need no extra wiring.
  - If a call goes to a producer module that has no `clients.audiences` entry, the call fails with an error naming that
    module, before any token is fetched. A call is never sent without a token.
  
  What each deployment must set (the values come from the owner or runway, the names are below):
  
  - `identity.service_tokens.issuer`: the ZITADEL issuer URL, the same as the bearer issuer.
  - The secret `IDENTITY_SERVICE_ACCOUNT_KEY`: the service account's ZITADEL key file (JSON). Set
    `identity.service_tokens.keySecret` to use another secret name.
  - `clients.audiences`: for each producer module the service calls, the project id of the product that serves it.
  - In ZITADEL, the service account's access token type must be JWT, because the receiving service checks the token
    against the issuer's public keys.

### Patch Changes

- 926faa4: A dependency imported only through its `./contracts` entry stays fully hosted when it drives a port gen binds without
  injection: the action pipeline's own (`EventOutbox` for `ctx.publish`, `IdempotencyStore`, the offline, review and
  step-up stores, `ReplicaReads`), the follow-the-system defaults and the server contributions' tokens. Before, such a
  package was hosted contracts-only and the port was left unbound ("EventOutbox is not bound").
- 557809c: A package that ships routes in its `react` or `native` entry gets its `Routes` ref table, `.stackra/gen/routes.ts`
  (`#stackra/routes`): one `routeRef` per route stem, keyed `<module>_<stem>` as its manifest's `ui.routes` records and
  its host app registers, so the package's own pages link to its routes by ref.
- 8b42c02: A published package's manifest lists its extension points in `services`, beside the services that inject them, so a
  host's wiring binds them. Commerce customers injects `AccountService` from `@stackra/loyalty-kit`, whose
  `LoyaltyKitExtensionPoint` had no binding and failed with `UnboundTokenError`.
- 1083617: Memory-tier tests now run actions in the actor's tenant, as production does, so `runAsTenant` wraps around `run()`
  become optional. Under `createTestingModule(...).useDrivers("memory")` the tenancy testing plugin binds
  `MemoryCallIsolationDriver` as `CallIsolation`: a `BelongsToTenant` row built inside the call carries the actor's
  tenant before it is flushed. An actor with no tenant stays a platform call. Inside `runAsTenant(T)`, an actor of
  another tenant is refused with `TenantSwitchRefusedError`, as the real driver refuses a tenant switch. An explicit
  `.override(CallIsolation, …)` still wins. The driver is test-only: production wiring never lists it. Gen's Vitest setup
  now loads `@stackra/tenancy/testing` for a member on `@stackra/tenancy`, as it loads the database and clients testing
  entries.
  
  **Upgrading.** A product's memory-tier tests now run each action inside its actor's tenant, so a test that relied on
  no isolation can fail after the bump:
  
  - Arrange each tenant's rows under that tenant: `await runAsTenant(tenantA, () => Factory.new().create(...))`, then
    `runAsTenant(tenantB, …)` for B's rows. A row built inside `runAsTenant(A)` by an actor of B is refused
    (`TenantSwitchRefusedError`), and a row whose `tenantId` differs from the `runAsTenant` tenant throws.
  - Call `run(Action, input, { as: actor })` outside any `runAsTenant`, or inside the actor's own tenant. A
    `runAsTenant(tenant, () => run(...))` wrap around an action of that same tenant still works but is no longer needed.
  - `drainOutbox()` delivers each event in its actor's tenant. Call it outside `runAsTenant`: inside `runAsTenant(T)`, an
    event of another tenant is refused in the memory tier (production's own transaction would not refuse it).
- a2c8821: A seeder that injects its repositories or services now runs wherever seeders run. A seeder is not a binding, so the
  container could not build one with its dependencies: `.seed()` and `stackra db seed` built it with no arguments and its
  first repository call failed. `seederOf(container, type, deps)` (`@stackra/database/node`) builds a bound seeder from the
  container, else the class with its constructor tokens resolved in the container. Gen lists those tokens in the seed
  entry (`SeederEntry.deps`) and registers them in the test setup (`registerSeederDeps`, `@stackra/database/testing`).
- fb6e2b3: A role-gated setting approval: `@Setting({ approval: { by: SystemRole.Owner } })` holds a change until someone holding
  that role approves it, beside the existing four-eyes `approval: true`. The revision records the role (`approvalRole`,
  migration `settings.0003_add_setting_revision_approval_role`); `SettingsResolver.approve(id, approver, roles)` refuses
  an approver without it (`SettingApproverRoleError`, forbidden) and fails closed when the calling action passes no roles.
  The role is the control, so its holder may approve a change they wrote; `decidedBy` records who did. One change needs
  one approving role. Gen treats a role-gated key as approval-marked too.
- @stackra/money@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/support@0.23.0

## 0.22.0

### Patch Changes

- e41d9a1: A class gen names in a wiring comes from the entry that really exports it. `BearerConfig` is imported from
  `@stackra/app/server`, both in the follow-the-system row and in a package manifest's driver, service and config
  entries, which now name the entry whose barrel exports the class (`@stackra/app`'s configs live in `src/config` but are
  exported from `./server`). Before, every service declaring `@stackra/app` failed typecheck on 0.21.0 with
  `Module '"@stackra/app"' has no exported member 'BearerConfig'`. A new test checks every class gen names by hand
  against the real package entry.
- 4663a61: A package's generated `tsconfig.build.json` is written in oxfmt's layout (short arrays on one line), so a member's
  `oxfmt --check` passes on the file exactly as gen writes it.
- @stackra/money@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/support@0.22.0

## 0.21.0

### Minor Changes

- 2974e54: Subresource Integrity for extension bundles. The bundle build records a sha384 for every emitted file in
  `bundle.manifest.json` (`integrity`). Runway refuses to publish a bundle whose file is missing or changed since the
  build, carries each value by URL on the edge release, and the shell page pins every bundle URL with it: an
  `integrity` attribute on each modulepreload and stylesheet link, and the import map's `integrity` block for the
  chunks no link names. A bundle built before this has no `integrity` and renders as before.
- ae9cb23: One generated Encore auth handler for user and service calls (ADR 0209, amendment of 2026-11-07, point 5).
  `@stackra/app/server` adds `CallAuthenticator`: it reads `Authorization: Bearer`, verifies the token with
  `verifyBearerToken` under `BearerConfig` and the bound `JsonWebKeys`, and maps it to its actor with
  `@stackra/identity`'s `actorOf`, answering `{ userID, actor }` (`CallAuthData`). Every failure is one
  `BearerTokenInvalidError`, with no detail and never the token; a `Stackra-On-Behalf-Of` header is refused until the
  forwarded user token is verified. For a service with endpoints, `@stackra/gen` now writes
  `.stackra/encore/<member>/auth.ts`: the app's one `authHandler` over those two headers, which runs `CallAuthenticator`
  and answers `APIError.unauthenticated` on its refusal, and the app's one `Gateway`.
- a785356: The geospatial field kit on PostGIS (ADR 0314, STA-1432):
  
  - `@stackra/contracts`: the `GeoPolygon` and `GeoLine` types beside `GeoPoint`.
  - `@stackra/validation`: the `geoPoint()`, `geoPolygon()` and `geoLine()` schemas.
  - `@stackra/model`: the `GeoPointType`, `GeoPolygonType` and `GeoLineType` column types (EWKT in, `ST_AsGeoJSON` out).
  - `@stackra/database`: `t.point()`, `t.polygon()` and `t.line()` with default GiST indexes, the `areaCovers`,
    `withinMetresOf` and `intersectsArea` conditions, the `HasLocation` trait, and PostGIS in the PGlite memory driver
    and `db diff` when a member installs `@electric-sql/pglite-postgis`.
  - `@stackra/gen`: the `geo` kind, mapped to `geography(<shape>,4326)` columns, entity column types and the schemas.

### Patch Changes

- d25a7a0: An action or query whose only actor is anonymous now gets its HTTP route, served with `auth: false`, instead of no
  route at all. Only a call whose actors include no user, agent or anonymous caller (a system-only job) has none.
- 9feea9d: A dependency whose port the member injects from its `./contracts` entry stays fully hosted, so the port's drivers are
  wired. Before, a service that injected `FileSystem` from `@stackra/filesystem/contracts` and imported nothing else of
  the package was hosted contracts-only and failed at boot with `No driver is bound to FileSystem`. Only a dependency
  imported for its events and types goes contracts-only. The same holds for a port named in a `DriverName<Port>` config
  field: `DriverName<LogReporter>` from `@stackra/logger/contracts` lists `console` and `otlp` again instead of an empty
  enum.
- 00a2477: A service's wiring now binds the ports the action pipeline itself requires for what the service declares, not only
  the ports a constructor injects: `EventOutbox` for an integration event (own or hosted, which `ctx.publish` writes), a
  `meter` or `analytics`; `IdempotencyStore` for an action that is not `Idempotency.Never`; `DeviceSequenceStore`,
  `OfflineCapStore`, `ReviewItemSink` and `StepUpCheck` for `offline`, `offline.cap`, `accepts` and `stepUp`. Before, a
  service that only published through `ctx.publish`, or only declared `idempotency`, threw "… is not bound".
- 4242bbb: A tool's `idempotentHint` is set only when a repeat cannot run twice: a query, or an action whose `idempotency` is
  `Idempotency.Required` or `Idempotency.Derived` (ADR 0099 amendment of 2026-11-08). `Optional` runs a call without a key
  every time and `Never` ignores the key, so neither tells an MCP host that a retry is safe any more.
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/money@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Minor Changes

- 6623da1: A dependency a member imports only through its `./contracts` entry is hosted contracts-only: gen carries its
  `src/contracts/` integration events (so the outbox and topic emitters know their wire names) and hosts none of its
  models, migrations, actions, drivers, roles or permissions. A dependency imported any other way is hosted whole, as
  before (STA-2567).
- 667a3b5: Every `registerActions` row now carries its output class, so the action pipeline can leave `@ShownOnce` fields out of
  the idempotency store. The new warning `secret_output_kept` names an action that is not `Idempotency.Never` and returns a
  secret-named output field (`signingSecret`, `apiKey`, `accessToken`) with neither `@ShownOnce` nor `@Hidden`.

### Patch Changes

- a7b7e58: `@Replaces(Port)` now builds the replacement with its constructor dependencies: gen writes the replacement's
  constructor tokens on each `replaces` row (`deps`), and the container passes them, as it does for any driver. Before,
  the replacement was built with none and its injected fields were silently undefined.
- @stackra/money@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

## 0.19.0

### Minor Changes

- 58a8fa5: Every write action's permission is at least L2 (STA-2096, owner decision 2026-11-04). gen refuses an action whose
  permission is L0 or L1 with `action_risk_below_write`. Raised: `collaboration.room.publish`, `media.upload.create`,
  `data_maintenance.synonym.create` and `.update`, `analytics.analytics_batch.ingest`, `consent.consent_snapshot.issue`,
  `identity.passkey.challenge`, `loyalty_kit.loyalty_account.enroll` to L2;
  `segments.segment.recompute` and `privacy.subject.export` to L2 (system); `loyalty_kit.loyalty_account.redeem` and
  `.stamp` to L3 (a points balance); `loyalty_kit.loyalty_account.expire` to L3 (system); `panel.view.share` to L2;
  `identity.passkey.verify` (it mints a session) and `identity.passkey.confirm` (it keeps a new key) to L4;
  `webhooks.webhook_delivery.send` (an external send) and `access_log.access_log_entry.purge` (it deletes for good) to L4
  (system).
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
- 1cc3bd3: The write floor and the call-shape checks are staged. `action_risk_below_write`, `idempotency_missing`,
  `query_above_l1` and `step_up_missing` print as warnings in 0.19 and gen still writes; with `STACKRA_GEN_STRICT=1`
  they refuse, as they will everywhere from 0.20. Fix them in each product before 0.20.
- afd7846: Gen has warnings: a `GenError` with `severity: "warning"` prints as `<at> warning <code> ...` with its fix, never stops
  gen writing, and comes back in `warnings` from `generateMember` and `generate`; `stackra gen` and `stackra gen --check`
  print it and exit 0, while an error still exits 1. ADR 0101's checks run in the full pass as the new exported
  `checkActionFirst`: `action_without_workflow` warns an action that takes another service's client, a sibling module's
  service or `ConnectionStore` and starts no workflow, and `workflow_without_action` refuses a controller, command or
  listener that takes a workflow or `WorkflowRunner`, or starts a workflow itself. The source reader records the
  workflows a class starts as `DeclaredClass.workflows` (STA-340).
- 0da5f7a: Step-up works out of the box (STA-340). `@stackra/identity` ships `IdentityStepUpCheckDriver`, the `identity` driver of
  the actions pipeline's `StepUpCheck` (`requireAssurance` with `IdentityConfig.stepUpMaxAgeMinutes`; a call without
  assurance is refused). gen binds it by default in every service that declares `@stackra/identity`; a host without
  identity binds none and its step-up actions still fail closed. `@stackra/actions/testing` adds
  `MemoryStepUpCheckDriver`, picked by `.useDrivers("memory")`: a test passes `assurance` at the declared level to
  `run`, and a call without it is refused `step_up_required`.
- 0e0de4f: Gen refuses a misshapen call. `checkCallShape` runs once per action or query in the manifest pass and refuses a query
  whose permission is L2 or above (`query_above_l1`), a query with `preconditions` (`query_precondition`), an action with
  `cache` (`action_cache`), an L3 or L4 action a user can call with no `stepUp` (`step_up_missing`) and a client write,
  an action with an endpoint or a tool, with no written `idempotency` (`idempotency_missing`). Each refusal carries its
  fix. Write `idempotency: Idempotency.Optional` on a client write that is safe to repeat: it is the default the
  pipeline already applies, and it now also sets the tool's `idempotentHint`.
  
  The actions pipeline asks `StepUpCheck` only when the caller is a user. A service, job, system or agent call carries
  no assurance, so an action that both users and services call can declare `stepUp` and its service callers keep
  working; a user call with no `StepUpCheck` bound still fails closed (ADR 0406 as amended).
  
  `identity.operator.bootstrap`, `identity.session.end_user` and `privacy.hold.release` declare
  `stepUp: AssuranceLevel.Aal2`, so a user call to them now needs a bound `StepUpCheck`. The client writes of identity,
  privacy, access-log, loyalty-kit, data-maintenance, media and collaboration that declared no idempotency write
  `Idempotency.Optional`; their manifests gain the `idempotency` entry and `idempotentHint: true`.
- 0e0de4f: Step-up for the L3 and L4 user actions STA-2096 raised (STA-340):
  
  - `@stackra/actions`: `stepUp` also takes `{ exempt: "first-factor-enrolment" }`, for which the pipeline asks no
    `StepUpCheck`; the action enforces its own rule.
  - `@stackra/gen`: refuses the exemption on any action outside `FIRST_FACTOR_ENROLMENT_ACTIONS`
    (`step_up_exemption_unlisted`).
  - `@stackra/identity`: `identity.passkey.confirm` takes the exemption. A first strong factor needs a fresh sign-in;
    once the user has one, a new passkey needs AAL2. Each enrolment is audited with `firstFactor`.
  - `@stackra/loyalty-kit`: `points.redeem` and `points.confirm_redemption` need AAL2 from a user. `points.earn_visit` is
    service-only and loses its `POST /loyalty/visits` endpoint: call it from the till or booking service.

### Patch Changes

- ee00741: A host's wiring no longer binds `DiscoveryService` (or `Container`), which the container builds itself: a service that
  injects it only lists it among the `platform` classes. The binding gen wrote had `deps: [Container]`, whose constructor
  is private, so the host's build failed with TS2322 (commerce stock).
- 5830168: The generated tenant-isolation test now reaches the services it missed (tenancy audit 2026-11-07, section 6). gen
  writes it for a service whose owned tables come only from the packages it hosts (their manifests' models with
  `BelongsToTenant` or `BelongsToTenantOrPlatform`), not just for one with an owned model of its own. And gen writes
  `.stackra/vitest.int.config.ts` when it emits an `.int.test.ts` under `.stackra/tests/`, so a member with no authored
  int test can run gen's test through `stackra test --tier int`.
- ef04935: `model_tenancy_missing` now checks packages too (tenancy audit 2026-11-07; ADR 0210 amendment). A package model that
  is neither `BelongsToTenant`/`BelongsToTenantOrPlatform` nor `Model.global(...)` prints a warning in 0.19 and will be
  refused from 0.20. A table an ADR names is skipped (today `achievements.award_verifications`, ADR 0368 decision 5).
  The new staged check `model_tenancy_migration_missing` warns when an owned model's table is created or altered by the
  member's migrations but none of them calls `t.belongsToTenant()`; it refuses under `STACKRA_GEN_STRICT=1` and from
  0.20.
- 0921f1f: `Idempotency.Never`: an action whose output must never be kept (a credential) ignores a sent `Idempotency-Key`;
  every call runs and nothing is stored in or replayed from the idempotency store. `HttpDevicePairingDriver` sends no
  `Idempotency-Key` on the credential pickup (`hubSender(config, credential, { idempotencyKey: false })`), so the hub
  never keeps the answer that carries the token.
- dd9427a: `assertRowSecurity` now audits every table, not only those holding the owner column: a table without it fails unless
  `PLATFORM_TABLES` (the migration ledger, the action store, cache and lock tables) or the new `platform` option names it
  with a reason. An owned table must have exactly one permissive policy, `pol_<table>_<column>`, the `FOR ALL` owner
  equality, and only restrictive policies named after their column beside it (ADR 0347 decision 5). The probe seeds a
  row of each owner itself, so the cross-owner read always runs, and also checks that an unset setting sees no row and
  the owner sees its own. gen's generated tenant-isolation test passes the service's `Model.global` tables and
  `MODEL_SCOPE_EXEMPTIONS` as `platform`. A table under a scope-path policy with no `tenant_id` now fails the audit.
- fc845f4: `assertRowSecurity` stages its every-table check like gen's tenancy checks. Until 0.20, an unlisted table without the owner column is a warning, not a failure. `assertRowSecurity` now returns these warnings. Each one names the table's group, read from the catalogue:
  
  - an ancestor `scope_path` table awaiting the contract step;
  - a `scope_id` table whose policy reads the owner setting;
  - a system table with no row-level security, awaiting its ADR decision;
  - otherwise, unclassified.
  
  With `strict: true` or `STACKRA_GEN_STRICT=1`, these tables fail the audit as they will from 0.20. Every other finding still fails at once: the policy shape of an owned table, the probe's checks, a listed table that holds the column, and a listing with no reason.
  
  gen's tenant-isolation test now prints each warning and passes when the audit returns only warnings.
- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/money@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- 2a7bc6d: A service that hosts a package with a searchable model (`@stackra/loyalty-kit`'s `LoyaltyAccount`) now derives
  that model's `Search<Model>Query` into its own `#stackra/search` and imports it from there. The package's own copy
  lives in its unpublished `.stackra/gen`, so the host's registrations used to import a class the package does not
  export (TS2305).
- @stackra/money@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/support@0.18.1

## 0.18.0

### Minor Changes

- 79dcafb: A service must declare `encore.dev`: gen refuses one whose generated Encore files import it undeclared
  (`generated_dependency_missing`), since Encore Cloud installs it from the service's package.json when it builds the
  deploy commit. Add `"encore.dev": "catalog:"` to each service and `encore.dev: 1.58.8` (the Encore CLI version) to the
  catalog.

### Patch Changes

- @stackra/money@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/support@0.18.0

## 0.17.2

### Patch Changes

- 2da4d9d: Fixes from typechecking os on 0.17.1. Runway's eleven commands and `stackra runway` are `bin` commands, so no member
  hosts them (their classes are not exported from `@stackra/runway/node`), and gen hosts console commands only from a
  member's runtime `dependencies`, never its devDependencies. A hosted package's entities carry no `~defaults` marker its
  published types lack, and a package-base override no longer imports a field hatch it does not use.
- @stackra/money@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/support@0.17.2

## 0.17.1

### Patch Changes

- @stackra/money@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/support@0.17.1

## 0.17.0

### Patch Changes

- @stackra/money@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/support@0.17.0

## 0.16.0

### Minor Changes

- 64cfc1d: Cross-app events (ADR 0511 decisions 11 to 19, STA-1910). Gen lifts `client_event_remote_transport`: a listener of a
  contract-only producer's event is registered like a sibling's and delivered through a generated inbox, never an
  Encore subscription. Such a service gets `#stackra/inbox` (`InboundEventsController` on `POST /events/inbox` over
  `RelayInboxService`, and `RelayInboxConfig` with the pinned producers' public keys and events), its Encore `api.raw`
  adapter (`.stackra/encore/<member>/inbox.ts`, exposed, `auth: false`) and the boot's `RelayInboxService` connect. A
  service whose `runway.yaml` has an `events` block gets the manifest's `relay` section (keys and subscribers per
  environment, no origins), an `env` row for its signing key's secret name, `#stackra/events-relay`
  (`EventsRelayConfig` picked by `STACKRA_ENVIRONMENT`), the wiring of `CrossAppFanOut`, `CrossAppRelayService` and
  the Postgres `DeliveryDriver`, and the cross-app relay loop in its boot. The new warning `client_event_unsubscribed`
  names a listener whose producer's contract does not list the service for that event; `GenerateResult.warnings`
  carries it and `stackra gen` prints it. Members with neither keep the same output.

### Patch Changes

- 6ed8ab1: `stackra gen` refuses `module_key_collision` when a declared package's migrations need a module key that one of the
  member's own modules with migrations also has, instead of resolving the need to that module and reporting a
  cascade of `migration_cycle` errors. A member module that only shares a package's key stays allowed.
- c6e4715: `#stackra/settings` keys a section's field `<section>.<name>`, so two sections of one module may share a field name
  without a duplicate key (TS1117). `settingKeys` strips the section back off: each key keeps its `name` and its
  `<module>.<section>.<name>` path, and files written by an older gen still work.
- 5bf8ad3: Fixes from the os 0.14 typecheck. Gen reads a trait's enum, `Translated`, list and prefix-less `PublicId` fields by
  their types instead of `json()`. A declared contract package wins over a same-named sibling service folder. A hatch
  import named like an `X$` the schema file declares comes in aliased. In validation, `Fields`/`InputFields` stop
  recursing on `Json`, drop every `~` brand key (a config's `~kind` and `~config`), and `Same` compares readonly arrays
  at any list-view depth.
- @stackra/errors@0.16.0
  - @stackra/money@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- @stackra/money@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/support@0.15.0

## 0.14.4

### Patch Changes

- @stackra/money@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/support@0.14.4

## 0.14.3

### Patch Changes

- @stackra/money@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/support@0.14.3

## 0.14.2

### Patch Changes

- @stackra/money@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- @stackra/money@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/support@0.14.1

## 0.14.0

### Patch Changes

- @stackra/money@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/support@0.14.0

## 0.13.0

### Patch Changes

- @stackra/money@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/support@0.13.0

## 0.12.0

### Patch Changes

- @stackra/money@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/support@0.12.0

## 0.11.1

### Patch Changes

- @stackra/money@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/support@0.11.1

## 0.11.0

### Patch Changes

- @stackra/money@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/support@0.11.0

## 0.10.0

### Minor Changes

- e57b9a1: `stackra gen` writes an `env` section into `stackra.manifest.json` (ADR 0173 amendment 2026-11-04, STA-2104): one
  row per environment name the member's configuration classes declare (`Config({ env })` names and `@Secret` fields),
  with its kind (`secret`, `public`, `config`), type, rules, refused prefixes and environments; a service adds its
  hosted packages' rows, an app only their public rows, and each gets the Infisical path `/runtime/<member>`. `@Secret` takes an optional second
  argument, `{ refuse, environments }`, read by gen. `StackraManifest` types the section.

### Patch Changes

- 05da3d4: An action is never advertised to MCP clients as read-only, even at L0 or L1; only a query at L0 or L1 is.
- 242ebe4: The migration compiler's macro recorder and two tests typecheck again under `exactOptionalPropertyTypes`.
- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/money@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Minor Changes

- 3db6529: The docs-site target can now write a Fumadocs site. `emitDocsSite(input, "fumadocs")` prerenders the site to static files with Vite and React Router. It writes the pages under `content/`, the navigation as a page tree in `app/site.json`, the site shell, `llms.txt`, `llms-full.txt` and `_redirects` under `public/`, and a transitional map for the Mintlify component names. It refuses a redirect from a page's own path (`docs_redirect_shadows_page`), a redirect to nowhere (`docs_redirect_target_missing`) and an unmapped, unimported component (`docs_component_unknown`). `DocsConfig` gains `redirects`. Mintlify stays the default until a docs app switches (STA-2026). For a docs member whose generated site is Fumadocs, `stackra dev` and `build` run React Router, and they name `pnpm install` when the site's dependencies are missing. `stackra lint` builds the site, then checks every internal link, image and anchor in it, and exits 1 naming each broken link by page.
- c19ca9c: Gen records each record `Policy<Model>` in a manifest `policies` section (class, model, module, file and the model's
  `modelFile`, own then hosted with `from`, written only when there is one), writes `registerPolicies([...])` in
  `#stackra/registrations` from it, and a service's boot calls `connectPolicies(container)`. Until now nothing paired a
  model with its policy, so `ctx.authorize(record)` ran no policy and a caller holding a permission could act on another
  principal's record, such as another customer's loyalty account (STA-2045).
- 502cba1: A service's generated Encore app gains its service declaration and its endpoints. Every service gets
  `.stackra/encore/<member>/encore.service.ts` (`export default new Service("<member>")`), and a service with an own
  action or query that has an endpoint gets `.stackra/encore/<member>/api.ts`: one `api()` per such entry, with its
  derived method and path, typed by its input and output schemas, running the call through
  `ActionPipeline.execute` inside `app.handlers.run`.
  
  The actor comes only from Encore's verified auth data (`getAuthData()` of `~encore/auth`, `{ userID, actor }`). An
  endpoint is `auth: true` unless its call lists `ActorKind.Anonymous` in `actors`; that one is `auth: false` and runs as
  an anonymous actor when no session is presented. The auth handler that returns the auth data comes with the generated
  gateway; until then `encore build` refuses the `auth: true` endpoints. A hosted package's entry, and one whose schema
  the member does not declare, get no endpoint yet. Gen now refuses a route whose path parameter is no field of the
  input (`endpoint_param_unbound`), since Encore binds path parameters from the input.

### Patch Changes

- b210fc8: A service that runs `@stackra/outbox` now connects the outbox writer as the native-write watcher in its generated
  `boot` (`connectNativeWriteWatcher`), so a native `CrudService` write (increment, soft or archive delete, restore,
  repath, purge) reaches the change log, and search indexes, segments and `@ConsumesChanges` consumers no longer keep
  stale or deleted rows (STA-2047).
- e80a99b: `stackra gen --check` locks permissions, roles, config keys, schema names, endpoints and reports (`identity_changed` unless `@Renamed` names the old identity), and accepts an integration event version bump; `@Renamed` may mark a report class.
- c00ae11: Migrations apply after the modules they depend on and after the owner of each macro they call (ai after tenancy); a migration that imports anything but `@stackra/database` or `#stackra/migrations` is refused (`migration_import_forbidden`); a service's own macros are merged into `Blueprint` through the generated `.stackra/gen/blueprint.ts`.
- 94354cc: The generated public SDKs: the TypeScript client now requests the base URL plus the endpoint path, so a base URL with a
  path prefix (`https://example.com/api`) keeps it, as the Python and PHP clients already did; a host-only base URL
  requests the same URL as before. Every write in the TypeScript, Python and PHP clients now sends an `Idempotency-Key`:
  the caller's when passed, else a UUID v4 generated once per call before the request (`crypto.randomUUID()`,
  `uuid.uuid4()`, `random_bytes`), so a retry around the request replays one call. A `GET` sends none. A TypeScript
  runtime without Web Crypto passes `idempotencyKey` on writes.
- dbe1e9d: Gen writes `.stackra/gen/ui.ts` (`#stackra/ui`) for a member that declares `@stackra/ui`: it re-exports `Component`
  from `@stackra/ui/native` on an app that renders only on iOS and Android, and from `@stackra/ui/react` otherwise. A
  class component (`class Greeting extends Component<GreetingProps>`) now type-checks; the class-components compiler
  still removes the import before a bundle loads it. The `.` entry exports the emitter as `emitUiFacade`.
- b174a17: `stackra db diff` reports pivots, search columns and partial indexes faithfully. `expectedSchema` now expects each
  many-to-many relation's pivot table, named by `pivotTable` or `<table>_<field>`, with the two `varchar(33)` keys the
  ORM names (`<owner>_id` and `<target>_id`, or `<table>_1_id` and `<table>_2_id` for a self-reference), the owner's
  `tenant_id` and their same-module foreign keys, so a migrated pivot is no longer `undeclared_table`. A `@Searchable`
  model expects `search_text` and `search_filters`; `diffSchemas` tolerates the search vectors and `__v<n>` shadows only
  on such a table and reports search columns on any other table as `undeclared_column`. A partial index's predicate
  compares as Postgres renders it (multi-word and array casts, quoted identifiers, `<>`, `= ANY`, `<> ALL`, `~~` and
  `between` folded), so a correct partial index is no longer `index_shape`.
  
  `ManyToManyOptions` documents the pivot name the ORM uses without the option, `<table>_<field>`.
- 2ae4f65: `sort_not_indexed` and `filter_not_indexed` now judge the resource trees gen reads in this run, not the committed
  `stackra.manifest.json`. A sortable column, default sort, tiebreak key or filter on a path no index leads with is
  refused in the run that adds it, including a first run with no committed manifest; a tree only the committed manifest
  still holds is no longer judged. `checkTableIndexes(ir, manifest)` takes the manifest this run derives.
- f9c825d: gen binds Menu, Shortcut, Store, Bridge (request-scoped) and ExtensionPoint classes; a config override keeps its base's key. The container's binding kinds gain `shortcut` and `extension_point`.
- Updated dependencies [2e43c48]
  - @stackra/contracts@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/money@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- 928dcc0: A service's generated `boot` now calls `connectVisibilityFilter(container)` beside the hold registry and sequence time
  zone, so reads AND the bound `VisibilityFilter`'s conditions, `UserStamps` take the running call's actor, and
  `callTimeZone()` reads the call's time zone; until now nothing outside tests connected it, so record visibility, user
  stamps and the call time zone were all off (STA-2044). The database testing plugin connects the compiled app the same
  way on every compile, and the memory database runs the `StampSubscriber`, so unit tests see what production does.
- 7dd35b3: A member's generated Vitest setup imports each generated schemas file statically and calls the new
  `markMemberSchemasLoaded()` from `@stackra/container/testing`, instead of awaiting `loadMemberSchemas()`. In a
  consumer, `@stackra/container` sits in node_modules, which Vitest leaves to Node, so the schemas loaded through Node:
  with no `#` imports-map fallback and no legacy decorators, every unit test failed at import (STA-2032).
- @stackra/money@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- 448c52f: Gen writes `.stackra/gen/i18n.ts` before it loads a member's resource classes, so a resource that takes its labels
  from `#stackra/i18n` loads on a clean checkout instead of being refused as `resource_unloadable` (STA-1947).
  
  The shared walk over a host's dependency manifests is renamed `dependencyContributionsOf` (was `contributionsOf`), so
  it no longer shares a name with `@stackra/navigation/testing`'s `contributionsOf`.
- @stackra/money@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/support@0.7.1

## 0.7.0

### Patch Changes

- @stackra/money@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/support@0.7.0

## 0.6.1

### Patch Changes

- @stackra/money@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/support@0.6.1

## 0.6.0

### Minor Changes

- 71bbf08: An app that hosts `@stackra/panel` now composes the panel resources its dependencies record: its route tables register
  the trees on native as well as the browser, and gen writes `#stackra/resources` (`Resources` and `resourceList`), each
  resource's route constants with the operation refs its consumed services' clients export. One resource key from two
  classes is refused (`resource_duplicate`). A page whose operation no consumed service's client exports gets no route
  and is listed with its reason in `unboundOperations`; a `true` list or get waits on STA-1971. The walk over the dependencies' manifests is the shared `contributionsOf` step (STA-1947).
- 99750d4: A package records the `Route` and `Menu` classes of its `react` and `native` entries in its manifest (`ui.routes`, with
  the page beside each route, and `ui.menus`), and an app's route tables list them on the runtime their entry serves,
  imported from `<package>/<entry>`, so no app hand-writes a `register()`. Every menu, the app's own and its packages',
  is registered under its key through the new `registerMenus` of `@stackra/navigation`, and `useMenus(kind?)` lists them
  for a shell. One route or menu key from two owners is refused (`route_duplicate`, `menu_duplicate`) (STA-1947).
- e15d9c3: Gen records every panel resource in the manifest's `ui.resources`, under `<module>.<model>`: the tree its builder
  members return, with its owning `module`, its `class` and, in a package, the `from` a host imports it from. Action
  and query classes in the tree are written as their locked keys, and a service or app also lists its hosted packages'
  resources. `generate` takes a `loader` to run the resource classes; `stackra gen` passes one on Vite's module runner,
  and a run without one refuses a member that declares a resource (`resource_loader_missing`). New refusals:
  `resource_unloadable`, `builder_impure`, `resource_operation_unknown` and `resource_duplicate` (STA-1947). The loyalty
  kit's manifest now records its `LoyaltyAccountResource`.
- e250d4f: Gen writes one `registerActions([...])` in each member's `#stackra/registrations`, a row per action and query with its
  locked key, permission, risk, effects and input schema, so the pipeline validates input and checks the permission of
  every call. `IamAccessControlDriver` now refuses a call with no registered permission instead of letting it through,
  and lets an anonymous caller past `require` and `authorize` only for a class whose `actors` list `anonymous`; the
  manifest marks such a call `anonymous: true` and its OpenAPI operation takes no security. `stackra validate` lists
  every anonymous-callable call, and a test pins today's five (STA-2025).

### Patch Changes

- f0478cd: A service's generated entity schema lists the `"~defaults"` marker the schemas file adds as a non-persisted property,
  which `EntitySchema<T>` requires (TS2741 in `.stackra/gen/entities`); a package's committed entity list does not, since
  its model type has no such key. The `service` preset turns `declaration` off (a service publishes no `.d.ts`, and the
  entity schema types name `EntityCtor` from @mikro-orm/core, which a service cannot name: TS2883), and is tested to keep
  `.stackra/encore` out of the typecheck (STA-1894, STA-1880).
- 0090b9c: A `?:` field whose `@Field(zod)` hatch already ends in `.optional()` compiles to `.exactOptional()` instead of
  `.optional().exactOptional()`. The latter's output admits `undefined`, which `?:` under `exactOptionalPropertyTypes`
  does not, so the schema's `$Check` failed with TS2344 in every consumer that wrote such a hatch (STA-2022).
- b98f7ea: Gen recognises a package's migration macros whichever peer-variant copy of `@stackra/database` they extend: a macro is a
  class whose chain reaches the `Macro` kind base and that implements `apply`, no longer `instanceof` the member's own
  copy, which silently dropped them (`t.belongsToTenant is not a function`). A migration that calls a blueprint method no
  macro supplied now names the macros gen collected in its `migration_compile_failed` message (STA-2006).
- @stackra/money@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/support@0.6.0

## 0.5.1

### Patch Changes

- @stackra/money@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/support@0.5.1

## 0.5.0

### Patch Changes

- @stackra/money@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/support@0.5.0

## 0.4.0

### Minor Changes

- 0b660e0: The schemas file now augments each shape that has initializers with `declare module "<its import path>"`, naming them in
  the type-only `~defaults` brand (STA-1694), so `CallInput` can make the defaulted fields optional. Regenerate to pick it
  up.
- 3ce01cf: A package's entity list is a committed generated contract, `src/node/entities.gen.ts`, written by `stackra gen` and kept
  fresh by `stackra gen --check` (ADR 0294 R10 and ADR 0295, amended 2026-11-01, STA-1874). Each package's `./node` now
  ships its `<KEY>_ENTITIES` inlined in the build instead of importing the gitignored `.stackra/gen/entities/` at runtime,
  which failed: the 0.3.0 builds of these packages carry that broken import until this release. `stackra validate`
  expects the re-export from `#node/entities.gen`, and the doc standard skips `*.gen.ts` files.
- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).
- 1c22c33: `stackra db seed` runs a service's seeders: gen writes `.stackra/entry/seed.ts` (boot, direct database url, no relay loop), `runSeeders` runs `minimal` then the profile, each seeder built by the container in its own transaction with a seed ledger row, skipping a seeder whose source is unchanged (`--again` re-runs). Production refuses `demo`, `test` and `--again` without `--allow-production` and records who ran it. `stackra seed-pack` runs the same step after its records. A service's `boot` takes `url` and `relay` options.
- c9cf778: Add the approval stage gen refusals (STA-1724, ADR 0509): `approval_not_constant`, `approval_on_query`,
  `approval_window_too_long`, `approval_actor_not_allowed`, `approval_credential_input`,
  `approval_condition_dependency` and `approval_condition_reads_unmarked`, and the `approval_condition` kind
  (`access/<name>.approval-condition.ts`).
- aa21e6b: Gen reads a consumed service from a sibling folder or from a dependency whose `package.json` has `stackra.kind`
  `contract` (a producer's published `stackra.manifest.json`, OpenAPI and lang, no source) and whose manifest `member` is
  the service, never by matching a dependency's member name, which could pick a package's manifest for a service of the
  same name. A contract package is never hosted. Its client and lang are generated; a listener of its events is refused
  with `client_event_remote_transport` until the event-transport ADR. `StackraKind` gains `contract` (a new kind, so
  skills is minor); `stackra add` does not offer it; repo-checks asks a contract package only for its kind and manifest.

### Patch Changes

- b99d4af: Gen's output now typechecks in consumers. The generated member module aliases a dependency's module class that shares
  the member's own name (`PaymentsModule as StackraPaymentsModule`); a model that writes its own `[OptionalProps]` gets no
  generated one that would redeclare it (TS2717); and a client leaves out an enum's schema constant nothing reads
  (TS6133 under `noUnusedLocals`).
- b531c97: A generated schema's `X$Check` leaves out its driver-name fields on both sides: `DriverName<Port>` widens to every
  registered driver name when the port has no `~key` brand, so a shape with one failed `Same<>` (TS2344). The `X$`
  schema still validates the field with `z.enum` of the driver names gen found.
- 0cf32d7: A service with a database gets `.stackra/gen/encore-sqldb.d.ts`, the `encore.dev/storage/sqldb` types its boot's
  import of the generated Encore database file needs, so the service typechecks without `encore.dev` installed (TS2307,
  STA-1795). The Encore app under `.stackra/encore` keeps the real types.
- 457b107: A package with nothing to export yet gets an empty `.` entry (`export {};`), so its build makes an empty
  `dist/index.mjs` instead of tsdown falling back to `src/index.ts` and failing (STA-1753).
- 4561f10: A service now registers its hosted packages' permission sets and module roles at boot, not only its own. Manifest permission entries carry `module`, `member` and `file`, and a new `roles` section lists each module role with its key, so the host can import and register them. Regenerate committed manifests.
- 823d985: A package or service with an `.int.test.ts` under `src/` also gets `.stackra/vitest.int.config.ts`, the generated unit
  config narrowed to the integration tier with `intTier`, which `stackra test --tier int` runs; no member authors a
  `vitest.int.config.ts`.
- d675b4d: `@stackra/gen/node` exports `checkMigrationDrift(root)`: it compiles a service's migrations, replays them through the
  member's own `@stackra/database/node`, builds the schema its models declare and returns their differences. The `.`
  entry exports the pure parts: `expectedSchema` (tables, columns, nullability, `@Index` indexes under their `idx_`
  names, `fk_` foreign keys), the field-to-Postgres type map `postgresTypeOf` with `postgresTypeAgrees`, `diffSchemas`
  and `formatSchemaDifference`. A class facet now records its constant arguments after the first as `rest`, so
  `@Index(["a"], { unique: true })` keeps its `unique` and `where`.
- ca7d004: The wiring file also writes `interface PortRegistry` (port key to `typeof <Port>`) beside `DriverRegistry`, so
  `DriverName<Port>` narrows without a brand on the port. A hand-written `~key` brand that is not `<member>.<Port>` is
  refused with `port_key_mismatch`.
- 1856ee0: The generated entry imports `registerPermissions` from `@stackra/container`, so a member that declares permissions but no
  roles no longer imports `@stackra/iam`; `registerRoles` still comes from iam (STA-1890, ADR 0513).
- d0b1ef3: The generated registrations call `registerPermissions` for every `Permission` static (`.system()` and `.restricted()` ones included) and then `registerRoles` for every module role, so a real boot knows which permissions are system-only or restricted and what each module role holds. `Permission.Lx.restricted()` statics are now read into the manifest too.
- 3400ff6: Gen's `registrations.ts` no longer imports an Integration that has no Connection: it was imported and never read, which
  failed a consumer's `noUnusedLocals` (TS6133).
- 13b7dff: A service's full run refuses `queue_unprovisioned` when an environment in its `runway.yaml` has no `queues.<name>`
  entry for a queue its job actions run on, `default` aside (STA-1727). A member with no runway file or no environment
  is not refused.
  
  **Upgrading:** a product whose services run job actions on a named queue must add that queue under every environment
  its `runway.yaml` declares, `environments.dev` and `environments.preview` included, before `stackra gen` passes on
  this release:
  
  ```yaml
  environments:
    dev:
      queues:
        invoices:
          visibilityTimeoutSeconds: 300
    preview:
      queues:
        invoices:
          visibilityTimeoutSeconds: 300
  ```
- dbb60dc: A settings section (a schema-typed field with no initializer) is emitted `.prefault(() => ({}))` in `#stackra/schemas`,
  so a group with no stored value for a section reads that section's field defaults instead of throwing a ZodError. A
  wrong-typed stored value is still refused. Run `stackra gen` to regenerate.
- bb08f25: `MemoryDimensionValuesDriver` is the `memory` candidate of `DimensionValues`: a consuming service projects the values the owning service's events make live (`project`, `retire`); nothing is live until projected. Gen binds the workflow node's `ServiceAckService`, `AutomationService` and `ChecklistService` where a member injects them and registers their model partners, as it does `RuleSetService`.
- 5f63e58: `Integration({ key })` takes an optional written key of two snake_case parts (`connectors.stripe`), for an Integration
  whose key stored data already names (STA-1739). Gen's manifest uses it in place of the derived
  `<module>.<snake(class)>`, refuses a malformed one (`integration_key_invalid`) and still refuses two Integrations with
  one key (`identity_collision`). Without `key`, nothing changes.
- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [58c7da9]
  - @stackra/contracts@0.4.0
  - @stackra/support@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/money@0.4.0

## 0.3.0

### Minor Changes

- 23e556c: New check `credential_field_not_encrypted`: a `@Classified(DataClassification.Credential)` field must be named by `HasEncryptedFields` (STA-1677, ADR 0494).
- ccc0b0f: Add the client tool target (STA-1631, ADR 0490): `emitClientTools` writes `#stackra/client-tools` for an app from its
  routes, the panel resources of its dependency manifests, placed action prefills, theming previews, tours and anchors,
  grouped by declaring module. Refuses `client_tool_collision`, `prefill_tool_off`, `anchor_undeclared` and
  `context_record_not_public_id`. Adds `anchors` and `anchorReferences` to `MemberIR`, read by `readAnchors`.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- d0569d2: A service's generated `boot` connects `AutomationService` to the container when the service runs `@stackra/workflow`
  (STA-1699, ADR 0495), so publishing an automation checks its principal's scope through `ScopeOwnership`.
- 4bdb23b: `gen --check` passes on a clean clone: a generated file that is missing is drift only when the member commits it
  (`stackra.manifest.json`, `openapi.json`), so gitignored `.stackra/` output and root shims no longer fail the check
  before gen has run (STA-1742).
- d05f876: `egressOf` accepts a `baseUrl` that is exactly one camelCase `{field}` (STA-1665): the egress entry is
  `{ origin: "{field}", fields: ["field"] }`, and the managed client checks the resolved URL at run time. Every other
  refusal is unchanged.
- c9296d9: A class whose shipped `.d.mts` base is typed `import("@stackra/config").ConfigClass<…>` keeps its kind: the reader
  takes the import type's qualifier when the base has no type name (STA-1738).
- 8dead7a: <!-- Purpose: release note for the typed queue registry. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0148; STA-1723. -->
  
  Gen writes `#stackra/queues` for a service with a job action: `Queues`, built with `queues()` of `@stackra/queue` over
  the queues its job actions name and `default`, so a job writes `queue: Queues.Billing` and a queue no job names any
  more is a type error. The reader reads `Queues.<Name>` before the file exists.
- 499effb: A service's generated `.stackra/tsdown.config.ts` annotates its default export `ReturnType<typeof library>`, like a
  package's already does, so it no longer fails typecheck with TS2883 when tsdown is not the service's own dependency
  (STA-1743).
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/money@0.3.0
  - @stackra/support@0.3.0

## 0.2.0

### Patch Changes

- 9a2a6b0: `stackra gen` now compiles the migrations of packages installed from the registry. They ship as TypeScript source under
  `node_modules`, where Node refuses to strip types, so gen failed with `migration_load_failed` in every product service
  that depends on a package with migrations. `loadSourceModule` strips such a file into `.stackra/cache/sources/` and loads
  that copy, which resolves `@stackra/database` from the member root.
- bab9fe1: A package gets a gitignored root `tsdown.config.ts` shim re-exporting the generated config, so plain `tsdown` runs from
  the member root, where `.stackra/entry/*` resolves (with `--config .stackra/…` tsdown took `.stackra/` as its cwd). The
  generated Vitest config passes with no tests only for a member with no source (fresh from `stackra new`); a member with
  source and no tests still fails.
  
  A package's entry barrels skip files directly in `src/`: those are hand-written entries a package.json export names (an
  OS shell's `register`), and two of them re-exported from `.` collided.
- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/money@0.2.0
  - @stackra/support@0.2.0

## 0.1.0

### Minor Changes

- 0abe92d: A service's generated `#stackra/boot` now connects `EventBus` (when the service runs `@stackra/events` or
  `@stackra/outbox`) and `InboxService` (with `@stackra/outbox`) after the container is ready, and disconnects both
  when the shutdown signal aborts, so registered listeners, consumed-event subscribers and relays receive events. Add
  `EventBus#disconnect` (removes only the subscriptions `connect` made) and `InboxService#disconnect` (drops the relays).
- 94ae85f: `AppendOnly` is enforced (stackra-256). `CrudService` refuses `update`, `increment`, `delete`, `restore` and `repath`
  on an append-only model with `AppendOnlyWriteError`; `purge` and `forceDelete` still remove rows for retention and
  erasure. `AppendOnlySubscriber` refuses a flush that changes a loaded row, and the generated boot adds it.
  `t.appendOnly()` revokes `UPDATE` on the table from `public` and the migrating role, and gen refuses an own
  `AppendOnly` model whose table no migration revokes it on (`append_only_not_revoked`).
- 62c7ae1: Pool budget wiring and a direct URL (ADR 0473, stackra-254). `DatabaseConfig.pool` (`max`, `min`, `idleTimeout`)
  sizes the pool of one instance and `PostgresDatabaseDriver.connect({ pool })` hands it to MikroORM for the primary and
  each replica. The generated boot passes it, with `DATABASE_POOL_MAX` over `max`; runway's `poolMaxOf` gives that share
  of the service's `poolBudget`. The migration and seed runners connect with `directDatabaseUrl()`
  (`DATABASE_DIRECT_URL`, else `DATABASE_URL`), so they never go through a transaction-mode proxy.
- 37e1aa8: Docs site target (stackra-176): gen assembles a docs app's Mintlify root into `.stackra/site` from a typed `DocsConfig`
  (pages in `src/docs`, assets in `src/assets`, snippets in `src/snippets`) with the `docs_*` refusals; `stackra
  dev|build|lint` run Mintlify in the generated site; runway's `MintlifyProviderDriver` (now a `Driver(RunwayProvider)`,
  so runway depends on `@stackra/container`) publishes it as an orphan commit to `targets.mintlify.branch`.
- c857043: Gen merges the `assets/lang` of every service a member consumes through a client into `I18n` (loaders import the
  service's files relative to the member), so an app's `I18n.orders.*` resolves. `remoteShape` of `@stackra/clients` is
  a schema kind base: `PickType`/`OmitType`/`PartialType` of a remote shape and a form that extends one compile against
  the client class's `schema` static (`ShapeIR.base` kind `remote`). `Settings.pick([...])` of `#stackra/settings` is a
  schema kind, so it is no longer `kind_unregistered_base`. A default naming a missing enum case is
  `shape_default_member_unresolved` instead of `shape_default_not_constant` (STA-1363).
- 0a38324: Gen writes the driver candidates of every declared package into the member wiring (memory, postgres and valkey alike),
  from the `classes` and `config` that package manifests now record, keeps an authored root `vitest.config.ts` that
  imports `./.stackra/vitest.config`, and the generated test setup loads `@stackra/clients/testing`. `@stackra/clients`
  adds a ClientFake-based memory `ClientTransport` (`CLIENTS_TESTING_PLUGIN`) and the `memoryTransport(app)` helper.
- 9fa326c: A service's gen run writes `.stackra/encore/encore.app` (`{ id, lang: "typescript" }`) from the root runway's
  `providers.encore.app`, so `stackra dev` (`encore run` in `.stackra/encore`) finds its app. A root runway without the key
  is refused as `encore_app_missing`; an `encore.app` at the member or repository root is refused as `encore_app_stray`
  (ADR 0091 decision 2, ADR 0029, STA-1322).
- 3840889: A service with a database gets `.stackra/encore/<member>/database.ts`, one Encore `SQLDatabase` over the compiled
  `.stackra/migrations` (ADR 0238, stackra-250). `#stackra/boot` now connects with that database's connection string
  instead of `DATABASE_URL`, passes the read replicas of `DATABASE_REPLICA_URLS` and the bound `DatabaseConfig`'s session
  timeouts, and adds `StampSubscriber`. The boot's options are `{ signal }`. New export: `emitEncoreDatabase`.
- 3730669: Emit a service's Encore CronJobs (`.stackra/encore/<member>/cron.ts`, ids by the new `cronJobId`) and broker-delivered
  queue topics and subscriptions (`queues.ts`); lock each Integration's egress entry, keeping a `{field}` host as data
  (`egressOf`, `egress_invalid`); refuse `sequence_misplaced` and `cron_job_collision`; connect the legal-hold registry
  and the sequence time zone in the boot; bind `SequenceService`, the floor-aware `SettingsReader` and
  `SettingsResolver` where injected.
- fb11778: A service's generated boot adds `new EncryptedFieldsSubscriber(container.get(FieldCipher))` to the database
  subscribers when any model, own or a declared package's, has `HasEncryptedFields`, so encrypted fields are never
  written in clear. New full-pass refusals (`checkEncryptedFields`): `encrypted_field_unknown`,
  `encrypted_field_unclassified` and `encrypted_native_write` (a native, query-builder or raw SQL write on an encrypted
  model). `FieldIR` carries the `@Classified` code (`classified`) and `MemberIR` the writes that skip the unit of work
  (`nativeWrites`) (stackra-262).
- f55eced: Write an app's Expo config (`.stackra/app.config.ts` and the root `app.config.ts` shim) from `defineApp`, the config
  classes, the lang and the brand kit's icon sets: identity, per-app languages and RTL, the passkey associated domain,
  expo-widgets with its app group and Live Activities, the alternate icons, the native share and spotlight plugins and
  the permission plugins. Refuses `expo_owned_key`, `expo_identity_missing`, `expo_permission_text_missing`,
  `app_icon_drift`, `app_definition_not_static` and an authored `app.json` or `app.config.ts` (`shim_authored`).
  
  One reader, `defineCall`, now reads the `export default define*` call for both the member facts and the Expo config,
  so a `defineApp(` quoted in a comment is never read and `area` and `targets` come from the top level only.
  `app_icon_drift` ignores the order `AppIconConfig.icons` lists the sets in.
- 165fae0: Register the generated report queries (`#stackra/reports`) and search queries (`#stackra/search`) like authored
  queries: each gets its manifest entry, derived endpoint, MCP tool and wiring binding (`reportQueriesOf`,
  `searchQueriesOf`), with the package input and output schemas under the module's `schemas`. The loyalty-kit manifest
  lists its `loyalty_kit.loyalty_account.search@1` query. The manifest records a query's `reads`, so a service's wiring reaches `ReplicaReads` for a hosted
  package's replica query too.
- a45aec8: Gen agrees with the `base-matches-suffix` lint (STA-1365). No `kind_unregistered_base` for a class extending `Error`
  (any `…Error`) in an `.error.ts` file, a base-less class in a `src/testing/` `.service.ts` harness, or a class under
  `// oxlint-disable-next-line stackra/base-matches-suffix -- reason: …` (`Container`, `ActionPipeline`). A driver of
  `@stackra/contracts` that extends its port is no `kind_suffix_mismatch` and has no constructor tokens. An abstract class
  is never `event_base_abstract` and its constructor is never read (no `token_not_a_class` for a protected base
  constructor); a class without a constructor now takes the nearest one its chain declares. `I18nKey` reads as the
  `i18n_key` string brand (a string column, `z.string()` cast to the brand). A member that declares packages without
  `@stackra/container` (`@stackra/testing`) gets no wiring, no member module and a container-free test setup, so no
  `generated_dependency_missing`.
- 727e5f7: A service's `stackra gen` now writes its compiled migrations to `.stackra/migrations/` (`compileMigrations`,
  `orderMigrations`, `emitMigrations`, `migrationId`): its own and its declared packages' migrations, compiled with the
  member's `@stackra/database`, ordered by module number and `Migration({ after })` across members, one `.up.sql` per
  step with its `.down.sql` inverse and the `-- stackra:transactional=false` header for online steps. Stale files are
  removed, and `gen --check` reports a stale, missing or leftover one (stackra-248, ADR 0159).
- 783fb5b: Read model additions (ADR 0336, stackra-64). A `ModelAddition(Base)` class in `models/<base>.model-addition.ts` is the
  `model_addition` kind (`<Base>Addition`); its fields are a shape. The manifest gains an `additions` section (base model
  key from the base's released manifest, side table `<module>.<addition>s`, wire key, fields) through `additionsOf`, with
  the refusals `addition_base_source`, `addition_target_missing` and `addition_key_collision`. The module's entity file
  writes a side-table `EntitySchema` per addition, keyed by the base record's id.
- 401d703: A host's wiring can now list the phone ports `AppLock`, `Passkeys`, `LiveActivities`, `DeviceSearchIndex`, `IncomingShare` and `AppIcon` with their config rows, defaulting to the Expo driver on an Expo-only app and to memory on the web and in a service. An app with both web and native targets gets a `nativeWiring` beside `wiring`, and its native entry uses it, so the phone takes the native drivers instead of memory. A host gets these rows only once the manifests of `@stackra/platform`, `@stackra/identity`, `@stackra/native-spotlight` and `@stackra/native-share` are regenerated to carry their driver tables and config rows; the committed manifests do not carry them yet.
- a3611b4: Gen reads the forms the OS gen pass refused: a bare `PublicId` (any prefix) and `PublicId<"a" | "b">` as the
  `public_id` kind with or without a decorator, `Readonly<Record<string, X>>`, imported regular expression constants,
  `Translated.of` defaults and `...this.<field>` spreads in override defaults, and a trailing `tool: false, // reason:`.
  `override_duplicate` applies only to real overrides (ADR 0305 rule 1), a query may take its own declared verb as its
  permission, and the member named after a package's module may host its model with the registered prefix (`hosts`).
  `TsHost` gains `trailing(node)`.
- 2562581: List declared rule outcome kinds in the manifest's `outcomes` section, locked by class; refuse a `@DocumentNumber`
  field whose sequence is not declared (`document_number_unsequenced`); spell the effect tag `external_communication`;
  register the workflow public-id prefixes `wfa`, `wfc`, `wfk` and `wfp` (STA-773, STA-756, STA-765, ADR 0425, 0342).
- 2c78113: The i18n target merges the `assets/lang` of every declared `@stackra/*` package into the member's `I18n`, keyed by the
  package namespace, scans `I18n.<namespace>.<path>` references (tests included) and refuses `i18n_key_missing` and
  `i18n_namespace_clash`. A shared `dependencyPath` resolves packages under `node_modules`.
- 2787c1e: Add `@stackra/gen`, the compiler of the programming model v3.1. Discovery reads a member's own source behind one host
  seam over the TypeScript 7 API (`typescript/unstable/sync`) with a TypeScript 6 fallback and no ts-morph, sorted by
  path: kinds from the `extends` clause, options as constants, partners from type arguments, constructor tokens,
  facets, `handle` shapes, refusals and shape fields with their rules and constant defaults. From that IR it derives
  every identity and writes the committed `stackra.manifest.json` (with `identity_collision`, `override_duplicate`,
  `permission_unknown`, `two_declarations_in_file`, `partner_mismatch`, the `shape_*` family and the `@Renamed` lock of
  `stackra gen --check`) and its `openapi.json` projection; the shape compiler (`X$`, `X$Check`, `{ input, output }` per
  action and query, `registerSchemas`); `#stackra/wiring` with the `DriverRegistry` augmentation; `#stackra/module`; the
  package entry barrels and the runtime entries. It ships the class-component compiler as a Babel plugin with
  `classComponents()` for Vite and the `@stackra/gen/metro-transformer` hook, and `./testing` helpers for contract and
  conformance tests (`loadManifest`, `previousRelease`, `expectBackwardCompatible`, `loadOpenApi`, `projectOpenApi`,
  `discoverWithGen`).
  
  The wave 9 catch-up adds the outputs the platform packages wait for: entity files with `[OptionalProps]` and
  `EntitySchema` read from each model's relations, initializers and getters; a service's registrations
  (`registerEntities`, `registerModelPartners`, `registerEventNames`, `registerJobs`, `registerScheduledJobs`,
  `registerConnections`, `registerWebhookEvents`, `registerOutboundWebhooks`, `registerSequences`,
  `registerSearchableModels`), `registerChanges` beside `registerSchemas`, its boot and inbound webhook route; wiring
  bindings for `repositoryOf(M)`, `journalOf(M)`, `IntegrationRuntime` and the platform services it injects; locked
  integration, sequence, block and route keys with the shared public id prefix registry; an app's route tables and
  block registrations per runtime; and the tool configs in `.stackra/`.
- ca33793: Add the `public` manifest flag and the public SDKs (OS ADR 0039): an action or query with `public: true` is recorded
  as `public` (refused without an endpoint, `public_without_endpoint`), and `emitSdks` writes TypeScript, Python and PHP
  clients for the public entries into `.stackra/sdks/`.
- c868bad: Wire the `@stackra/rules` node into a service that injects `RuleSetService`: the wiring binds it over
  `repositoryOf(Revision)` and the registrations write its `RuleSet` model partner (`PLATFORM_PARTNERS`). A
  `PLATFORM_BINDINGS` token may now be a per-model token.
- 640ae17: Add the `searchable_semantic_ai_never` refusal (`checkSemanticSearch`, full pass only): a `@Searchable({ semantic: true })`
  text field whose `@Classify` data class says `ai: never` is refused. The source reader now carries a data class's
  constant effects on its `@Classify` facet as `options.dataClass` (STA-1251).
- 7cbd46d: `stackra gen` writes `#stackra/settings` (`.stackra/gen/settings.ts`): `Settings = settingKeys({...})`, one typed key
  per setting field of each settings class (sections flattened), with its type, default, scopes, bounds, nullability,
  `@Setting` flags, section, earlier name and label key. New `emitSettings` export. A class extending
  `Settings.pick([...])` now compiles an `X$` over the picked keys of the member's own settings classes; a key gen cannot
  resolve is refused as `settings_key_unresolved`.
- 0f3325f: Read the shapes the OS gen pass refused and give apps their client modules and permission sets.
  
  - A field typed with a `@stackra/*` class, interface, alias or union whose package ships `<Type>$` reads as the new
    `shipped` shape kind, imported back from that package (STA-1290). The `X$` is also found in the barrels of a
    declared package the program never loaded, so a member importing only `@stackra/contracts` finds `ScopeRef$` in
    `@stackra/validation`.
  - A package config override (`class ScopeConfig extends BaseScopeConfig`) takes each field's type and rules from the
    base's `Config({ schema })` options class and reads `...this.<field>` as that class's default. `Object.freeze(...)`,
    a shared `const` with a constant initializer, and `I18n.<namespace>.<path>` read as constants.
  - `#stackra/clients/<service>` matches the producer's manifest member in snake or kebab case
    (`compliance-privacy` finds `compliance_privacy`).
  - The generated client also exports one `moduleRef` client module per producer module (`ReviewsModule`) and one
    `permissionsRef` set per Permissions class (`ReviewPermissions.moderate`). The manifest records each permission's
    `class`.
  - Gen writes a root `vitest.config.ts` shim that re-exports `.stackra/vitest.config.ts`, so `vitest run` loads the
    generated setup; an authored root file is refused (`shim_authored`), never overwritten.
  - Every generated file, not only clients and schemas, is refused when it imports a `@stackra/*` package the member
    does not declare (`generated_dependency_missing`).
- d7c5bf2: Read exported `defineSlot` and `fillSlot` calls, list them in the manifest (`slots`, `fills`) for the OS registry, and
  refuse a fill that breaks its slot's contract: `slot_undeclared`, `slot_surface_mismatch`, `slot_props_mismatch`,
  `slot_fill_duplicate`, `slot_key_duplicate` and `slot_options_not_constant` (ADR 0438).
- 8c52f12: The manifest lists `surfaces`: each surface a shell dependency's slots sit on, with the shell line the member targets
  there (`targets: "console@3"`, from the shell's major) and the shell package (`surfacesOf`). Two shells on one surface
  at different majors are refused on the full pass (`surface_targets_conflict`, `checkSurfaces`). New
  `ExtensionBundleManifest` type and the pure `modulepreloadOf(shellEntry, bundleBase, bundle)` for the edge Worker's
  modulepreload links (ADR 0436, stackra-04).
- 4f92d09: Emit the system graph (ADR 0452, stackra-59). Every full run writes `.stackra/graph.json` (`memberGraphOf`): modules,
  called services, integration events published and consumed, tables, packages and ports with their driver candidates.
  `writeRepoGraph` (`./node`) joins a repo's member graphs and its `stackra.flows.json` into `stackra.graph.json`, and
  `mergeSystemGraphs` merges the os, commerce and product repo graphs into one; both use `systemGraph`, which resolves
  call and event edges, derives `usedBy` and flow tags and lists the gaps.
- 1ab0f73: Gen reads `Translated`, `TranslatedStrings` and `Upload<Bucket>` shape fields (STA-1218): zod, JSON Schema and
  OpenAPI output, and `TranslatedType` in a model's EntitySchema.
- 2c05f14: Gen runs in two passes so services that consume each other's clients in a cycle can bootstrap (STA-1232). Pass 1
  writes every member's `stackra.manifest.json` without its clients (a consumed service in the same workspace is no
  longer a refusal there); pass 2 writes the clients and the rest against those manifests, in rounds until one writes
  nothing. A refused run still writes its clients and, when only workspace services stand in the way, its manifest.
  New: `stackra gen --manifests` (pass 1 alone), `generate(root, { pass: "manifests" })`, `generateMember(..., { pass })`,
  `emitClients(ir, { pending })` and `MemberIR.workspaceServices`.
- 396e384: Packages ship their `stackra.manifest.json` (listed in `files`), and the manifest gains a `config` section that gen
  reads for package config rows instead of the `*Config` name suffix. `stackra gen --check` refuses an unshipped manifest
  (`manifest_unshipped`). New memory drivers: `ConnectionStore` (integrations), `ScopeResolver` (scope),
  `RealtimeFanout` (realtime), `ErrorReporter` (errors), `SecretStore` (config) and `FlagProvider` (feature-flags).
  Generated file headers keep ` *` on continuation lines, so every generated header changes on the next regeneration.
- 0a20a9f: Outbox change feed (ADR 0078 and 0221, amended 2026-10-28). Row changes go to a retained, day-partitioned
  `outbox.changes` log (migration `outbox.0004_create_changes`) instead of being deleted on delivery; each change
  consumer reads it from its own cursor (`outbox.change_cursors`), with backoff and a stall that drops nothing.
  `RowChange` gains opt-in `before`/`after` values (the new `CapturesChanges({ values, exclude })` trait and
  `changeCaptureOf` in @stackra/model drop encrypted and `@Classified` fields). New: the `ChangeFeed` port with memory
  and Postgres drivers, `ChangeFeedService` (`replay`, `resume`, `backfill`), `ChangeFeed.maintain` (run daily by
  `data_maintenance.change_log.maintain`) and
  `outbox.changeRetentionDays`, `ChangeConsumer.consumeMany` with `coalesceChanges`, and the `@ConsumesChanges(Model)`
  facet, which gen turns into `registerChangeConsumers` rows. @stackra/database adds `NativeWriteWatcher` and
  `connectNativeWriteWatcher`, so `CrudService`'s native verbs report their rows to the feed.
- 0e7eb1f: Serve a query's `cache` option on the server (ADR 0305 rule 31 as amended, STA-1445). `@stackra/actions` adds the
  `cache` step to `PipelineStage` (inside the interceptors, before `handle`): with a `Cache` from `@stackra/cache` bound,
  a query that declares `cache: { ttl, per?, invalidateOn? }` answers from its entry or runs `handle` once and stores
  the answer. `CacheScope` (`Principal`, the default; `Scope`; `Site`) says whom one entry is shared with, and the key
  carries the tenant, that holder and a fingerprint of the input and the request facts. `registerCachedQueries` and
  `QueryCacheEvictorListener` forget a query's entries in the event's tenant after an `invalidateOn` event commits, and
  `expectScopeCacheSafe` (`./testing`) proves a scope-wide query answers every caller the same. `@stackra/actions` now
  depends on `@stackra/cache`.
  
  `@stackra/gen` refuses `site_cache_reads_caller` (a site-cached query that reads its caller), registers the cached
  queries with `registerCachedQueries`, binds the evictor in a service that declares `@stackra/cache`, and wires each
  live query's refresh (`liveQueryRoutes`) in the boot of a service that runs `@stackra/realtime`. `emitBoot` takes the
  manifest as a second argument.
- 3b19f6d: Rate limits as ADR 0217 decision 2 promises (STA-1477). `RateLimitedError` carries the refusing bucket's
  `retryAfterMs`, `limit` and `remaining`, and the new `rateLimitHeaders` turns them into `Retry-After` and
  `RateLimit-*`. The pipeline keys the area bucket by (app, scope), passes the bucket's numbers on the refusal and, with
  an outbox bound, writes one `actions.rate_limited` usage event per refusal. `EntitlementRateLimitBudgetDriver` sizes
  the area bucket from the plan's `rate_limit.<area>_per_minute` and `rate_limit.<area>_burst` value entitlements. The
  generated HTTP adapter answers a rate-limited refusal with 429, its envelope and the headers.
- a32b62d: Add `@stackra/reports`: the `Report<Source>({ key, dimensions, measures, defaultFilter, permission })` kind base with
  time-grained and relation-path dimensions and a closed set of measures (count, countDistinct, sum, avg, min, max and
  formulas over other measures), the `ReportRunner` port and the `ReportRequest`/`ReportResult` contract. Gen reads the
  `report` kind, records each report in the manifest's `reports` section (refusing unknown paths and misplaced files) and
  writes one query class per report into `#stackra/reports`.
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- f746759: Row-level security conformance (stackra-258). `@stackra/database/testing` adds `assertRowSecurity` (every table
  holding the owner column has forced row-level security and its `pol_<table>_<column>` policy, the service role does
  not bypass it, and a rolled-back two-owner probe sees and moves nothing) and `usePostgres({ migrationsDirectory })`.
  `@stackra/tenancy/testing` adds `tenantIsolationOptions()`. Gen refuses a service model that is neither owned nor
  `Model.global` (`model_tenancy_missing`), records `global` on manifest models, and writes
  `.stackra/tests/tenant-isolation.int.test.ts` for a service with owned models.
- 3649655: Search parent invalidation and a facet drift check (data-layer gaps se3, se4, se10). `registerSearchableModels` now
  also watches every model a dotted `@Searchable` path walks to (`variants.sku`) with the new `RelatedChangeService`,
  which finds the parent rows through the relation path and re-indexes them, so their documents no longer go stale.
  `SearchableChangeService` gains `consumeMany` (one `$in` load and one `index` call per run), and both consumers skip
  an update that writes no field the document reads. Gen refuses `searchable_columns_drift` when a model's
  `@Searchable` text or filters differ from the latest `t.searchable` literals of its table.
- c526bed: A service's generated server entry now hands `createApp` its `#stackra/boot`
  (`createApp(Root, { wiring, boot })`), and the server `createApp` awaits it once the container is ready with
  `DATABASE_URL` and a shutdown signal that `close()` aborts after the drain, so the bus, inbox and relay connect at
  service start and stop on shutdown. The generated `boot` connects nothing when the signal has already aborted, and
  disconnects the bus and inbox at once when it aborts mid-boot.
- fa41d2d: The manifest follows ADR 0360 decision 4: a query, or an action a user can perform, is an MCP tool by default, and
  `tool: false` on one needs a `// reason:` line (`tool_reason_missing`). Tool entries carry derived MCP `hints`;
  actions carry their `effects` tags (`effect_unknown`); Integrations carry `roles` and `listing`
  (`integration_role_unknown`); a `replaces` section lists every `@Replaces`. Exports `toolHints`, `EFFECT_TAGS`,
  `INTEGRATION_ROLES` and `ToolHints`.
- 5e8114b: Resource tables get the full filter and sort vocabulary (reporting gap 5, ADR 0307 rule 2). `@stackra/database`:
  `CrudService.table` reads each filter value as a `TableFilter` (a value, a list, or `{ op }` for `range`,
  `dateRange` with bounds or a named relative range resolved by the new `TableOptions.period`, `gt`/`gte`/`lt`/`lte`/`ne`,
  `contains` and `isNull`) and a multi-key sort (`TableSort[]`, three keys at most, the primary key last). Any other
  object filter value, which used to reach MikroORM as is, is now refused with `table_filter_invalid`
  (`TableFilterInvalidError`). `@stackra/panel`: `Filter.range`, `Filter.dateRange`, `Filter.compare` with the new
  `FilterComparison` enum, `Filter.contains`, `Filter.isNull` (and the same on the table builder's filter factory),
  `.thenSort(key, direction)` tiebreak keys on the default sort, and `tableInput` sends each drawn value in its wire form;
  the web list draws range, date-range and is-null filters with `@stackra/ui`'s number, date-range and boolean editors.
  `@stackra/gen`: the full pass refuses a recorded resource table that sorts or filters on a path no index leads with
  (`sort_not_indexed`, `filter_not_indexed`).
- 8a1be69: The remaining v3 field decorators of ADR 0294 R6: `@Lowercase` (a transform gen compiles to `.toLowerCase()`),
  `@Hidden` and `@Visible({ audience })` with `OutputAudience` (serializers) in `@stackra/validation`, and `@OneToOne`
  in `@stackra/model`. Gen leaves a `@Hidden` field out of the shape's `X$`, its `X$Check` and the manifest's JSON
  Schema, so it never goes out on the wire (stackra-260).
- d19a3d5: Wire the round-14 features (STA-1385). A service that declares `@stackra/app` gets `.stackra/encore/<member>/http.ts`
  (`emitEncoreHttp`): `answerHttp` answers an `OPTIONS` preflight with 204 and `corsHeaders(request, CorsConfig)` and
  adds those headers to every other answer. Its wiring binds `OriginGuard` and `CsrfGuard` with the `app.cors` and
  `app.csrf` config rows and the `HealthIndicator` driver of each declared package (database, cache, queue, realtime,
  filesystem, search) with its config row (`SERVER_CONTRIBUTIONS`). `AgentRuntime` is bound with `AiMeter` and
  `DiscoveryService`. An app's browser route table registers the declared manifests' `ui.resources` trees with
  `registerResources` and lists `resourceLabelKeys`.

### Patch Changes

- 854d7a9: Add `apiCacheControl` to `@stackra/app/server` (ADR 0325 rule 22): an API answer to a signed-in request (an
  `Authorization` header or any cookie) or an answer that sets a cookie is `private, no-store`, over the handler's own
  header. The generated HTTP adapter (`answerHttp`) applies it to every answer (STA-1448).
- ae3d280: Add the `@stackra/config/contracts` entry and move the `SecretStore` port into it (one symbol, one entry): import it from
  `@stackra/config/contracts`; `@stackra/config` no longer exports it. Dependants import from the new entry.
- cc8db5e: Move the integration events' wire-name registry, `registerEventNames` and `EVENT_NAMES`, from `@stackra/outbox` down
  to `@stackra/events` (STA-1387). `@stackra/outbox` re-exports both, so its writers, inbox and existing callers are
  unchanged. Gen's `.stackra/gen/registrations.ts` now imports `registerEventNames` from `@stackra/events`, so a package
  below the outbox (`@stackra/actions`, with `AuditEntryRecorded` and `UsageRecorded`) registers its integration events
  without declaring `@stackra/outbox`, which would close a package cycle; gen no longer refuses it with
  `generated_dependency_missing`.
- bbec10c: `readAppDefinition` refuses a `defineApp` argument that is not static data (a spread, a call) as
  `app_definition_not_static` again, instead of reading the parse error as the definition (STA-768).
- 9c799c4: gen writes its committed JSON (`stackra.manifest.json`, `openapi.json`, `.stackra/graph.json`, `stackra.graph.json`
  and the merged system graph) in oxfmt's shape through the new `formatJson`: arrays that fit in 100 columns sit on one
  line. `oxfmt --check` now passes on the committed manifests without a format step; regenerate them once with
  `stackra gen` to pick up the new layout. The content is unchanged.
- 957fe36: Golden snapshot tests (STA-1320): `__golden__/` holds fixture workspaces for a service, a package with drivers, an app
  with clients, a docs app, a consumer of another service's manifest, package lang and eight whole-run refusals;
  `src/node/__tests__/golden.test.ts` runs gen over them and diffs the written files and refusals against the committed
  expected output (`UPDATE_GOLDEN=1` refreshes it). Tests only; gen's behaviour is unchanged.
- cda22dd: A driver over another package's base imports its port from that package's entry (`@stackra/search/contracts`), not
  the base's own `#contracts/index` path, which the member cannot resolve.
- cac7c42: A package's own wiring no longer binds the `SERVER_CONTRIBUTIONS` classes it ships (`QueryCacheEvictorListener` in
  `@stackra/actions`), nor links the driver tables their tokens reach, so `@stackra/actions` stops importing
  `@stackra/storage` through the cache's storage candidate (`generated_dependency_missing`). A service that declares the
  contribution's package still binds it (STA-1445).
- d5b457f: A package's own wiring lists a declared package's driver candidate without its tokens when they come from a
  `@stackra/*` package it does not declare, as it already did for an undeclared library. `@stackra/data-transfer` stops
  importing `@stackra/database` through the outbox's `postgres` `ChangeFeed`, and `@stackra/database` stops importing
  `@stackra/storage` through the cache's `storage` driver (`generated_dependency_missing`). Its tests take the port's
  default driver; a service, app or worker keeps the tokens and must declare the package.
- 780b049: Gen a v2 service (an authored `src/main.ts`, until STA-344) without the v3 runtime entry, tool configs and Encore app
  file, so `stackra gen` no longer refuses services/example and services/health with `generated_dependency_missing`,
  `encore_app_missing` or `shim_authored`. A v3 service is checked as before.
- a78c614: The generated inbound webhook route (`.stackra/gen/webhooks.ts`) now passes the request's decoded query parameters to
  `WebhookReceiver.receive` as `InboundWebhook.query`, so query-signed schemes verify (Paymob `?hmac=`, Tamara
  `?tamaraToken=`; STA-1359).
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
- 8b38906: Packages ship `stackra.manifest.json` in their tarballs (STA-1362). `@stackra/brand-kit` lists it in `files`. The
  workspace `.pnpmfile.mjs` beforePacking hook refuses to pack a Stackra package (a `stackra` field of kind `package`,
  tier other than `config`) whose manifest is missing or left out of `files`; the manifest is written by
  `stackra gen --manifests` and committed, never generated at pack time. The gen README and AGENTS.md say so.
- 1b4effa: `@stackra/platform`'s permission port is named `SystemPermissions` (key `platform.SystemPermissions`), beside
  `SystemAccessibility` and `SystemSettings`, so it no longer shares a name with `@stackra/devices`' `DevicePermissions`.
  Its drivers are `MemorySystemPermissionsDriver` and `ExpoSystemPermissionsDriver`; the card terminal and scale drivers
  take it as their permission parameter, and gen's host wiring defaults its `SystemPermissions` table.
- fd13f0e: Import the shared helpers from `@stackra/support` and delete the local copies (stackra-224): notifications
  (`base64url`, `htmlToText`), webhooks and licensing (`decodeBase64`; licensing also `isRecord`), rules (`isRecord`),
  data-transfer and identity (`crc32`), documents and experience (`escapeHtml`; experience's `./edge` and `./server`
  re-export support's), experience (`htmlToText`: the text part now has a blank line after each block, as notifications'
  did), seo and brand-kit (`escapeXml`; brand-kit now refuses a control character), market-packs (`canonicalJson`: the
  one canonical form, so integer-like keys sort as text), gen (`snakeCase`, `kebabCase`, `camelCase`, `pascalCase`),
  panel (`snakeCase`), calendar (`ageOn`, re-exported beside `LeapBirthday`) and identity (`ageOn`). Identity's
  `ActForOptions` gains `leapBirthday` (the market pack's 29 February rule; `march_1` when absent, the earlier
  behaviour). New dependency for each except licensing: `@stackra/support`.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [c56d7fe]
- Updated dependencies [2787c1e]
- Updated dependencies [5fe0327]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/money@0.1.0
  - @stackra/support@0.1.0

Written by Changesets on release; never edited by hand.
