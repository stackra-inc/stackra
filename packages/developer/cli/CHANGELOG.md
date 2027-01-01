# @stackra/cli

## 0.39.0

### Patch Changes

- Updated dependencies [eb5fe8b]
  - @stackra/runway@0.39.0
  - @stackra/mcp@0.39.0
  - @stackra/agents@0.39.0
  - @stackra/console@0.39.0
  - @stackra/gen@0.39.0
  - @stackra/repo-checks@0.39.0
  - @stackra/skills@0.39.0
  - @stackra/config@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/support@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Minor Changes

- 9e9d8eb: Replace the retired `mintlify` Runway docs target with `fumadocs` (ADR 0514) and add a dedicated `static-site` target for prerendered and static asset exports (ADR 0284).
  
  - **New `static-site` target & `DeployKind.Static`**: adds `targets["static-site"]` (`STATIC_SITE_SETTINGS_SCHEMA`), `renderStaticSiteWranglerConfig`, and `StaticSiteProviderDriver` supporting `build`, `outputDir`, `notFound` (`404-page` | `single-page-application` | `none`), `htmlHandling`, `domain`, `routes`, `deployOn` (`pull-request` | `merge-to-main` | `promote`), `checks`, single-site or multi-`members`, and Cloudflare Workers static assets (default) or Cloudflare Pages (`provider: "cloudflare-pages"`).
  - **`fumadocs` replaces `mintlify`**: removes `targets.mintlify`, `MintlifyProviderDriver`, and `mintlifyProjectDir`, replacing them with `targets.fumadocs` (`FUMADOCS_SETTINGS_SCHEMA`), `FumadocsProviderDriver` (delegating to `StaticSiteProviderDriver` with Fumadocs defaults), and `fumadocsProjectDir`.
  - **Breaking-change note (pre-1.0)**: removing `targets.mintlify` and `MintlifyProviderDriver` is a breaking schema/API removal (previously deprecated with a one-release notice); under Stackra's `0.x` fixed version group (`@stackra/*`), this ships as a `minor` bump (`0.37.1` -> `0.38.0`). If Stackra's release policy treats breaking removals as `major`, adjust this changeset to `major`.

### Patch Changes

- 7b479cf: `@stackra/vite-plugin` no longer installs `@stackra/runway` (STA-3931). It used runway for one type, `DevServerOptions`, which now lives in `@stackra/contracts`; `@stackra/runway/node` re-exports it, so existing imports keep working. Counted from the lockfile, the Vite plugin's production closure drops from 453 packages (15 workspace) to 395 (13 workspace); runway's is 67 (6 workspace), none of them runtime.
  
  - `DevServerOptions` moved from `@stackra/runway/node` to `@stackra/contracts`. Import it from `@stackra/contracts`; the runway re-export stays for one release.
  - A new guard beside the CLI's (STA-3917) counts the production install closures of `@stackra/runway` and `@stackra/vite-plugin` from `pnpm-lock.yaml` and fails when either holds a runtime package or grows past `TOOLING_INSTALL_BUDGETS`.
  
  ADR 0003 is amended (2026-12-09: developer tools never install a runtime package).
- Updated dependencies [f9d7761]
- Updated dependencies [198e842]
- Updated dependencies [9e9d8eb]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
- Updated dependencies [ad1a2b8]
  - @stackra/support@0.38.0
  - @stackra/gen@0.38.0
  - @stackra/runway@0.38.0
  - @stackra/repo-checks@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/mcp@0.38.0
  - @stackra/agents@0.38.0
  - @stackra/console@0.38.0
  - @stackra/skills@0.38.0
  - @stackra/config@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/agents@0.37.1
  - @stackra/console@0.37.1
  - @stackra/gen@0.37.1
  - @stackra/mcp@0.37.1
  - @stackra/repo-checks@0.37.1
  - @stackra/runway@0.37.1
  - @stackra/skills@0.37.1
  - @stackra/config@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/support@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- 74e4221: `stackra gates` runs the gates every run of a Stackra app must pass, as one command for CI and agents: `validate`'s phases, the new `bypass` phase (no app code imports Hono, Express, Drizzle, Better Auth, raw HeroUI or a vendor SDK that Stackra wraps; the list is Stackra's, and a reviewed exception is a `// stackra-allow-bypass: <reason>` line), `stackra gen --check`, and the new `design` phase (the design kit's board checker over every `boards/` and `screens/` folder, with zero findings). It writes `.stackra/gates.json` with the verdict (`green`, `red` or `gap`), the commit and a fingerprint of the tree. `stackra gates --verify` exits 0 only when that report is green, covers every gate and was made on the tree as it is now, so a runner or publish can refuse a stale, partial or red build; `stackra gates` refuses `--only`, `--skip` and `--affected`, since a report covers every gate over the whole app. `stackra check` runs `bypass` too. `design` runs only when named (`stackra gates`, or `stackra check --only design`), so an app's existing `check`, `validate` and `verify` runs are unchanged; in `stackra gates` it is a gap (a CI failure) until `STACKRA_DESIGN_CHECK` or `node_modules/.bin/stackra-design-check` names the checker. Both are skipped in the core repository (STA-3633).
- 4c69ecf: `@stackra/cli` no longer installs the `@stackra/app` runtime (STA-3917, owner ruling "slim the cli"). `pnpm dlx @stackra/cli` used to pull in the app runtime and everything under it (CSP, cache, database, notifications' dependencies) for a handful of names. Counted from the lockfile, the CLI's production closure drops from 450 packages (66 workspace packages, 9 of them runtime) to 244 (19 workspace packages, none runtime).
  
  - The CLI signs dev tokens itself: `stackra dev`, `stackra dev token` and the console line of `stackra dev` use the CLI's own copy of the dev issuer's facts and signer. `@stackra/app` keeps the verifier; a parity test holds the two equal, and a CLI-made token is still checked against the app's `verifyCallToken`.
  - `EdgeKvPrefix` and the `EdgeKvWriter` port moved from `@stackra/app/contracts` to `@stackra/contracts`. `@stackra/app/contracts` re-exports both, so existing imports keep working, and a driver bound to the port resolves as before; the port's manifest key is now `contracts.EdgeKvWriter`. `@stackra/runway` no longer depends on `@stackra/app`.
  - A new CLI test counts `@stackra/cli`'s production dependency closure from `pnpm-lock.yaml` and fails when it holds a runtime package or grows past `CLI_INSTALL_BUDGET.packages`.
  
  ADR 0282 is amended (2026-12-09: the slim CLI).
- 22f8600: New `stackra upgrade` (ADR 0199 decision 2, STA-145): moves an app to a newer Stackra release in one step. The target
  is `--to <version>`, else the latest release on the app's own registry (the `latest` of `@stackra/cli` where
  `--registry`, `STACKRA_REGISTRY` or the workspace `.npmrc` points). It moves every exact `@stackra/*` and
  `@stackra-pro/*` pin in `pnpm-workspace.yaml` and each member's `package.json` (prefix and layout kept; `workspace:`,
  `catalog:` and ranges left alone), runs `pnpm install`, the steps of any codemod in between and `stackra gen`, then
  prints the upgrade note of every release line it crossed, read from the notes the new CLI ships (`dist/upgrade-notes`,
  the pages of the docs' Upgrading section). `--dry-run` prints the pins with their diffs, the commands and the notes and
  writes nothing; `--no-install` writes the pins and prints the commands; `--from`, `--only`, `--list`, `--allow-dirty`,
  `--registry` and `--json`. It refuses a dirty working tree, an inexact version and a pin newer than the target (exit 2);
  after a failed command it names the re-run (`--from <old> --to <new> --allow-dirty`). It edits no source file: each
  note names the manual edits.
  
  New `stackra upgrade-notes [--from] [--to]`: prints the upgrade notes between two versions, from the app's oldest pin to
  the latest release by default, or as `--json`.
  
  A `stackra` launcher installed outside the app now runs `upgrade` and `upgrade-notes` itself instead of handing them to
  the app's own, older CLI, which does not know them ("The command "upgrade" does not exist").
- 3b38a38: `stackra runway deploy` hands Runway gen's gateway writer (STA-3827), so the product's API gateway module is written
  from the checked-out services' routes before the gateway ships.
  `stackra create --target workers` says where the API host goes: the generated services are private behind the gateway,
  so the comment above `targets.cloudflare-workers.members` points at `gateway.environments.<env>.customDomains`.
- 66c211c: `stackra create --surfaces console,admin,mobile` picks the surfaces a new app ships (STA-3662). Each chosen surface gets
  its root runway entry: `surfaces.console` and `surfaces.admin` (the admin preset) on `stackra/console@0`, delivered as
  a static site, and `mobile.app` on `stackra/mobile@0` with an identity from the app's key, its icon folder and its store
  listing per locale. A surface the profile declared but was not chosen is removed. The console line package becomes a
  dev dependency from `catalog:stackra` while a console surface needs it. In a terminal the same choice is a question
  whose default is the profile's own; with no terminal and no flag nothing is asked, the profile's surfaces are kept and
  the run says which. An unknown surface, an empty list or `none` beside a surface is a usage error (exit 2).
- ef71f40: The local developer MCP behind `stackra mcp` describes only what exists and serves real commands as tools (STA-2873).
  The hand-written `LOCAL_TOOLS` table, which promised manifest sections that do not exist, is gone: every tool is now
  a console command declared `tool` (`DEV_TOOL_COMMANDS`) served through `toolsOf`, so its schema, hints and handler are
  the command's. New tools: `app_info` (the repository's facts), `routes` (HTTP endpoints and app pages), `check`,
  `test`, `typecheck` and `lint` beside `manifest`, `new`, `gen`, `validate` and `verify`, and `@stackra/cli` adds `ls`
  beside `doctor`, `explain` and the database inspections. `new` takes the options of `stackra new` (the feature kinds
  run in the service `member` names) and still lists exactly the kinds the CLI passes as `newKinds`, refusing any other
  before it runs; the seven `design_*` tools are served as before, after the command tools. The runner tools return structured results (Vitest counts and
  failures, TypeScript and oxlint diagnostics by file and line, gen refusals with their fix, `stackra check` findings by
  phase) and take a `member` to run in. Every tool is listed with its MCP hints (`readOnlyHint`, `destructiveHint`,
  `idempotentHint`); a tool that writes is refused with `deployed_target` unless `STACKRA_ENVIRONMENT` says `dev` or
  `test` (an unset value is not local) and the call names no other environment, and `stackra mcp` and `stackra dev`
  set `STACKRA_ENVIRONMENT=dev` themselves when it is unset; the proxied engine tools (`runtime_<name>`) follow `nextCursor`
  across every page. `app_info` reports an unset environment as `name: null, deployed: true`.
  `@stackra/console`'s `tool` option takes `destructive` and `idempotent`, and `ConsoleTool` carries both. `StackraRunner`
  and the CLI's `context.cli` take an optional `{ cwd }`. `@stackra/mcp` exports the `DevToolHost` port.
- dac959f: `stackra dev` runs a service on local workerd with no Docker when the dev environment sends services to Cloudflare
  Workers (`environments.dev.destinations.services: cloudflare-workers`, which `stackra create --target workers` now
  writes with the Workers driver preset). It exports the dev Workers build, uses the Postgres `DATABASE_URL` names or
  starts PGlite (`@electric-sql/pglite-socket`), migrates it, serves through `wrangler dev` with local queues, Durable
  Objects, KV and R2, fires the Cron Triggers every minute and reloads on edits. Runway adds `DevServiceRuntime`,
  `devServiceRuntimeOf`, `WORKER_DEV_SETTINGS` and `renderWorkerDevConfig`. A dev environment without the line keeps
  the self-hosted engine and its Docker dev compose (STA-3294).
- 0aeb582: `stackra create` and the new `stackra agents setup` run with no one to answer, for scripts, CI and agents' sandboxes
  (STA-3624).
  
  - `stackra create --registry <url>` names the registry the starter comes from and the app's `.npmrc` maps; without it
    the registry is chosen as before. A value that is not a URL exits 2 before any question.
  - `--yes` now also answers the machine check's "create anyway?", so a terminal run with `--yes` never stops there.
  - Every child step of `create` runs with `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` and `GIT_TERMINAL_PROMPT=0`: no step gets
    standard input, so a question there could never be answered.
  - `stackra agents setup --target claude-code|opencode|cursor|codex` (repeatable) makes each tool's folder, writes what
    the tool needs that `agents sync` does not (OpenCode's `opencode.json` and guard plugin, Cursor's `.cursor/mcp.json`),
    then syncs. Without a terminal a missing `--target` exits 2 naming the flag; a conflict, a broken `.mcp.yaml` or
    drift the sync cannot fix (an OpenCode guard plugin that does not run the guard) exits 1.
  - `@stackra/agents` adds `setupAgents`, `AGENT_SETUP_TARGETS`, `opencodeConfig`, `cursorMcpConfig` and
    `readMcpServers`, and ships the OpenCode guard plugin as `assets/opencode/guard-plugin.mjs`.
- d2dad9b: `stackra new app:console <name> --targets web,pwa,desktop` picks an app's build targets, as ADR 0249 and the
  scaffolding guide describe (STA-3664). The list is written to the app's `stackra.config.ts`, which gen reads, and the
  `desktop` target adds `node` to the member's runtimes. `app:desktop` takes the flag too and always builds `desktop`.
  Every other kind refuses the flag, and an unknown target or one the kind cannot build is a usage error (exit 2) that
  names the targets it takes, before anything is written.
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

### Patch Changes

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
- 88d1fcb: Without mise, `stackra dev`'s machine check (and `stackra doctor`) now checks the Node and pnpm on `PATH` instead
  (STA-3777). It reads `node --version` and `pnpm --version` and compares them with the root `package.json`:
  `engines.node`, and `engines.pnpm` or else the major version `packageManager` pins. A missing mise still only warns
  (STA-3765); when both tools meet the app's versions the `mise installed` warning says so, with what mise adds (every
  tool at the version `mise.toml` pins) and how to install it, and dev prints its warnings before it starts. When Node
  or pnpm is missing or too old, dev stops, and the new `Node.js version` or `pnpm version` row names the version that
  is needed. With mise installed the checks are unchanged. The prerequisites in the create and troubleshooting docs and the `create-stackra` README now agree: Node 24,
  pnpm 12, git and Docker, with mise optional.
- 6d76449: The CLI install guard reads only the `package.json` of each lockfile importer under `packages/` (STA-4029). Walking the tree also read manifests that are not members, and one that was not JSON broke the guard in CI.
- dcd16e3: `stackra new seed-pack` now writes profile READMEs that already pass the app's own `oxfmt --check .`
  (STA-2869). The demo README's first paragraph ran past 100 columns, and the paragraph naming the pack
  check was wrapped by hand, so the starter's `proseWrap: "always"` reflowed both; they are now filled the
  way the formatter fills them, whatever the product name. The feature kinds (`module`, `model`,
  `migration`, `action`, `query`) now keep package.json dependencies in code-point order, as pnpm writes
  them and oxfmt's package.json sort keeps them, instead of `localeCompare` order, which differed on case
  and punctuation; the catalogs `stackra new` writes or extends in `pnpm-workspace.yaml` follow the same
  order. A seed pack written before this release differs from the template under `stackra new --over`;
  run `pnpm format` once to clear it.
- ff63ae6: `stackra duplicate-exports` allows the Requirements Center codes and row shapes that `@stackra/requirements` owns and `@stackra/ui` mirrors in its parts' prop contracts (STA-3735): `RequirementCheckKind`, `RequirementItem`, `RequirementStatus`, `RequirementStep` and `RequirementStore`.
- e1efa1a: `stackra create` and `stackra add` read a tarball whose `dist.tarball` names another host (a registry alias, such as `npm.stackra.figentra.com` while the registry moves to `npm.figentra.com`) by its npm path `/<name>/-/<file>.tgz` on the registry's own origin. Before, `npx @stackra/cli create` from `npm.figentra.com` stopped at "Fetching the starter" with `refused a URL outside the registry`. The licence token still goes only to the registry's origin, the integrity check still proves the bytes, and any other off-origin URL is still refused (STA-3765).
- 59bd64d: `stackra new` adds `@stackra/locking` to a tenancy service with the actions, events, queues and scheduler it already
  adds: gen now binds `SchedulerService` for the service's crons, and its tick lock is `@stackra/locking`'s `Locks`, so
  the first `stackra gen` after the scaffold would otherwise stop on `generated_dependency_missing` (STA-3273).
- 4a2e137: `stackra create --target workers` now gives each service what `stackra dev` starts on a Workers dev runtime, so a fresh
  app runs on the first try (STA-3707). Before, the run stopped with "cannot start the local Workers runtime: ENOENT", and
  under `catalogMode: strict` the app could not add the missing packages without catalog entries.
  
  - Each service's `package.json` gets `wrangler` (`catalog:deploy`, for `wrangler dev`) and `@electric-sql/pglite-socket`
    with its `@electric-sql/pglite` peer (`catalog:`, for `pglite-server` when no `DATABASE_URL` is set) as
    devDependencies. A dependency the service already declares is kept as it is.
  - The root `pnpm-workspace.yaml` gets the catalog entries the starter lacks: wrangler 4.148.0 (the core `deploy` pin)
    and pglite-socket 0.2.18, the release whose exact peer is the starter's PGlite 0.5.15. Its `allowBuilds` lets
    `workerd` run the postinstall that fetches the runtime binary, unless the app already lists `workerd`.
  - A test holds these versions to the core catalogs, so a wrangler or PGlite bump fails until a Workers app gets the
    matching pins.
- 4e46157: `stackra doctor` warns, instead of failing, when mise is not installed: mise is optional for an app, as the create docs say, so `stackra dev` on a clean machine without mise no longer stops before it starts. A mise whose pinned tools are missing still fails the check.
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
- 1b8afaf: The `new` tool of `stackra mcp` takes every kind `stackra new` takes, `app:console`, `app:mobile`, `app:desktop`,
  `app:docs` and the feature kinds included. Its old `kind` pattern refused the colon of the app kinds. `serveLocalMcp`
  takes the kinds as `newKinds` and lists them as an enum in the tool's `inputSchema`. `stackra mcp` passes the CLI's
  own list (`newKinds()`, read from the command's usage), so there is one list and no copy of it (STA-3659).
- 79db420: `app:mobile` members are built by `stackra build --product` and shipped through Runway's store workflow (STA-3665). A
  root runway mobile entry may name `member: apps/<name>` instead of a `template` line (exactly one of the two; a member
  entry lists no `packages`). The mobile job packs the member into `.stackra/mobile/<app>` with `pnpm pack`
  (`checkoutMember`, so `workspace:` and `catalog:` versions become exact), commits it, writes the Expo config and
  `eas.json` there from the entry, and starts the EAS build; the member's own folder is never written. A dry run writes
  the checkout and records the EAS build without starting it. The build manifest and the CLI report name the member, a
  runway that names no line needs no `--scope`, and the store workflow builds from the same folder. In a product,
  `stackra new app:mobile <name>` adds the `mobile.<name>` entry to the root runway, keeping its comments. A product with
  no mobile member is unchanged.
- a6a0a35: The Workers export now compiles MikroORM's entity functions in a fresh Node process each time. `registerEntities` keeps the first schema of each table for the life of a process, so when `stackra dev` re-exported a Workers service after an edit, the compile still saw the entities as they were before the edit, and the Worker ran with stale hydrators and comparators. The child process also no longer sees the deploy's tokens: it gets only the variables Node needs to start (STA-3765).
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
- 607d63b: Every runtime refusal code is in the error-code catalogue (STA-3950). The error-code reference has a Runtime section with a row, a cause and a fix for the code of every `Refusal` subclass under `packages/` (292 codes, grouped by kind), and gen's `ERROR_CODES` carries them with the new tool `runtime`, so `stackra explain payment_unknown` and the MCP's `explain` tool answer for them. `@stackra/repo-checks` adds the `refusal-catalogue` rule (`refusalCatalogueFindings`), which `stackra validate --repository` runs: a refusal with no row, or a row with no refusal, is a finding.
- fb63636: Fixes the unit tests on main found (STA-2705). `stackra test --coverage` and `stackra new action <name> --collection` reach their bodies: the commands did not declare the options, so the console refused them first. `stackra gen --json` reports every file a member wrote over the manifest pass and every round, not only the last round's, and counts the service runtime's files the same way. A tenant-owned model added to a service that runs `@stackra/tenancy` also declares `@stackra/scope` and `@stackra/entitlements`, which gen wires, so the next `stackra gen --strict` passes. The new-service scaffold pins `@vitest/coverage-v8` at 5.0.5, beside `vitest`. The service-only refusal of the engine-prepare command names the folder to run it from, not the hidden command.
- e4ba982: Add `stackra new ui-package <name>` (STA-3669): one command makes a product UI package whose `./console`, `./landing`
  and `./native` entries the Stackra shell lines load from the root runway's `packages` lists. Each entry is a default
  `register(registry)` export with a working example part (a console page and its navigation link, a home page section
  and its header link, a phone screen titled in every language), drawn with free `@stackra/ui` components, its words in
  English and Arabic, and a test. `--entries` picks some (`--entries console,native`), all three by default, and
  `--category` defaults to `experience`. The package exports one `./<entry>` per entry, each naming its file, authors its
  `tsdown.config.ts` and `vitest.config.ts`, and adds `react-router` (console) and `react-native` (native) as peers. The
  scaffold gains the `{{CAMEL}}` and `{{CONSTANT}}` tokens.
- 825051d: `stackra structure --write-docs` writes the structure page with the Lucide icon `network`, as the docs now carry it; `sitemap` is Font Awesome's name and drew nothing. The error-code reference lists the docs site warnings `docs_site_url_missing` and `docs_share_card_fallback` (STA-3788).
- 97351c1: `stackra create --target workers` gives each service `@stackra/locking` and `@stackra/cache`, the packages of the Durable Object classes the Workers preset binds, so a new Workers app type-checks on the first run (its Workers entry re-exports `LockObject` from `@stackra/locking/worker`).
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
- 2f9d5a2: A Workers service on the Hyperdrive database now boots with MikroORM's entity functions compiled ahead of time. MikroORM builds each entity's hydrators, comparators and key getters with `new Function`, which Workers forbid, so every request of a new `stackra create --target workers` app failed with "MikroORM generated an entity function at runtime, which Workers forbid" (STA-3765). Gen's Workers boot now imports `./orm-functions.worker` (a stand-in gen writes, with its types) and hands it to `HyperdriveDatabaseDriver.connect` as `compiledFunctions`; the CLI's Workers export (`stackra runway workers:export`, `stackra dev` on Workers and every Workers build) bundles the member's registrations with the esbuild of its wrangler, runs `compileOrmFunctions` of its `@stackra/database/node` in Node, and writes the module over the stand-in.
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [ef71f40]
- Updated dependencies [dac959f]
- Updated dependencies [999fbe2]
- Updated dependencies [776b4fe]
- Updated dependencies [f01e48f]
- Updated dependencies [c9b8037]
- Updated dependencies [ccc0fe3]
- Updated dependencies [f934edc]
- Updated dependencies [6d76449]
- Updated dependencies [7974a56]
- Updated dependencies [c592ae4]
- Updated dependencies [2881d96]
- Updated dependencies [de37cec]
- Updated dependencies [05f5e7f]
- Updated dependencies [33a32a6]
- Updated dependencies [ed73bf9]
- Updated dependencies [6d65c73]
- Updated dependencies [5961e4a]
- Updated dependencies [b4c6937]
- Updated dependencies [e89fdc8]
- Updated dependencies [959947a]
- Updated dependencies [3b38a38]
- Updated dependencies [7e62664]
- Updated dependencies [2c1e90d]
- Updated dependencies [f67e722]
- Updated dependencies [0aeb582]
- Updated dependencies [32bd94a]
- Updated dependencies [86f49d2]
- Updated dependencies [b78ff0c]
- Updated dependencies [5c1899e]
- Updated dependencies [1b8afaf]
- Updated dependencies [79db420]
- Updated dependencies [11ecbb1]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [d855108]
- Updated dependencies [1ff0cb6]
- Updated dependencies [f67e722]
- Updated dependencies [7fd114b]
- Updated dependencies [e8c0bf2]
- Updated dependencies [cbc58a2]
- Updated dependencies [607d63b]
- Updated dependencies [d114007]
- Updated dependencies [fa3ae59]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [66f4d11]
- Updated dependencies [78766ae]
- Updated dependencies [12b5b1e]
- Updated dependencies [caed5a9]
- Updated dependencies [1d4fa1d]
- Updated dependencies [dff2483]
- Updated dependencies [6de7369]
- Updated dependencies [b4266e3]
- Updated dependencies [6b7072c]
- Updated dependencies [48f64bb]
- Updated dependencies [91075e4]
- Updated dependencies [dc7315a]
- Updated dependencies [e945ca2]
- Updated dependencies [c3f4c2e]
- Updated dependencies [7996edf]
- Updated dependencies [3b38a38]
- Updated dependencies [f921977]
- Updated dependencies [9a976af]
- Updated dependencies [f4efc7c]
- Updated dependencies [74087a7]
- Updated dependencies [96f0465]
- Updated dependencies [e8d4e36]
- Updated dependencies [576ba5a]
- Updated dependencies [0e70a26]
- Updated dependencies [a20dd59]
- Updated dependencies [2f680c0]
- Updated dependencies [daf2fba]
- Updated dependencies [996b6ef]
- Updated dependencies [92c12b9]
- Updated dependencies [256d144]
- Updated dependencies [fd69880]
- Updated dependencies [d80908e]
- Updated dependencies [8dd84ce]
- Updated dependencies [4157792]
- Updated dependencies [f18c259]
- Updated dependencies [f30737a]
- Updated dependencies [2f9d5a2]
  - @stackra/gen@0.37.0
  - @stackra/runway@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/repo-checks@0.37.0
  - @stackra/mcp@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/agents@0.37.0
  - @stackra/support@0.37.0
  - @stackra/skills@0.37.0

## 0.36.1

### Patch Changes

- 381f0fe: The published `@stackra/cli` no longer holds a nested `package.json` (STA-3711). The scaffold templates it ships in
  `dist/scaffold-templates` carried each template's `package.json`, with `exports` and `imports` that Node.js ignores
  inside another package, and the release gate's publint refused the 0.36.0 tarball for them
  (`NESTED_PACKAGE_JSON_FIELD_IGNORED`). The build now ships each template manifest as `package.json.tmpl`, and
  `stackra new` and `stackra create` write it back as the member's `package.json`, so a new package or app comes out
  exactly as before. Templates a repository authors in `tools/scaffold/templates` keep `package.json`.
- @stackra/agents@0.36.1
  - @stackra/console@0.36.1
  - @stackra/gen@0.36.1
  - @stackra/mcp@0.36.1
  - @stackra/repo-checks@0.36.1
  - @stackra/runway@0.36.1
  - @stackra/skills@0.36.1
  - @stackra/config@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/support@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/app@0.36.1

## 0.36.0

### Patch Changes

- 914ca49: Behaviour fixes from the 0.34.0 CLI test matrix (STA-3462):
  
  - `stackra new --port` takes a TCP port from 1 to 65535; anything else is a usage error (exit 2) instead of `NaN` in the
    app's template.
  - `stackra test --tier int` at a workspace root runs `test:int` in every member through turbo, as `stackra test:int`
    does, instead of being refused (the other tiers, `--coverage` and the one-at-a-time load tier are unchanged).
  - `stackra create --profile` declares its choices (minimal, internal, full), so a typo exits 2 before the starter is
    fetched.
  - `stackra contract --today` must be a real calendar day: `2026-13-40` is a usage error.
  - `stackra seed-pack <product>` shows the product as a required argument, as the command always required it.
  - The retired `stackra spec gate` and `stackra spec trace` still exit 0 for this one release (the owner's ruling), but
    the notice now says the green result is deliberate and is not a passed check, and inside GitHub Actions they also
    print a warning annotation, so an old CI call is visible on the run's summary.
  - `--approved` on `stackra deploy` and `stackra promote` is described as ignored: the job's GitHub OIDC token proves an
    environment's approval (ADR 0468). The README no longer tells readers to pass it.
  - `stackra mcp exec` says `--env` is optional in its summary and option text.
- 661d955: `stackra create` no longer writes the starter repository's own workflows (`.github/workflows/starter-*.yml`, such as
  the template's create smoke test) into a new app; the app's own workflows are written as before (STA-2829).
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
- Updated dependencies [e786245]
- Updated dependencies [cb6eb77]
- Updated dependencies [fe51682]
- Updated dependencies [cbe17ea]
- Updated dependencies [b9a59f8]
- Updated dependencies [f895d14]
  - @stackra/gen@0.36.0
  - @stackra/app@0.36.0
  - @stackra/runway@0.36.0
  - @stackra/repo-checks@0.36.0
  - @stackra/config@0.36.0
  - @stackra/agents@0.36.0
  - @stackra/console@0.36.0
  - @stackra/mcp@0.36.0
  - @stackra/skills@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/support@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- e6fff11: `stackra new` works inside an app made by `stackra create` (STA-1954). The CLI now ships the scaffold templates as
  `dist/scaffold-templates`, so `app:console`, `app:mobile`, `app:desktop`, `app:docs`, `tooling` and a package with
  `--entries` or `--data` render in a repository without core's `tools/scaffold/templates` (a workspace that has its own
  still wins). A rendered member takes the target's catalogs: each `catalog:` or `workspace:` dependency points at the
  catalog that holds the package (`catalog:` for React, `catalog:stackra` for the framework in a product), and
  `stackra new` names any package no catalog holds. A package is named as `stackra new package` names it (the product's
  name in a product). `stackra new package` makes a standard category's folder when it is missing, since a created app
  starts with no `packages/`. `--dry-run` now writes nothing for every kind and lists the files it would write
  (STA-2616). The package template's config and root module are the `Config` and `Module` kinds (with an options
  schema and their dependencies), and it no longer authors `tsdown.config.ts` or `vitest.config.ts`, so `stackra gen`,
  typecheck, test and build pass on a new package.
- 0ba631e: `stackra test --tier wiring` runs a service's generated wiring suite (ADR 0182 decision 3, STA-2838). In a service it
  generates, delivers the pinned engine (as `dev` does), then starts the engine's test run with `STACKRA_TEST_TIER=wiring`;
  the `stackra test` that run starts reads the tier from that variable, skips gen, and runs Vitest with
  `.stackra/vitest.wiring.config.ts` inside the runtime. At the workspace root it runs `turbo run test:wiring` (a new
  uncached task). `stackra new service` writes a `test:wiring` script. It needs Docker. `STACKRA_TEST_TIER` counts only
  inside the engine's test run: anywhere else `stackra test` refuses it, a run that carries it never starts a second test
  run, and a test run that exits 0 without the inner run having started the suite fails. The outer test run is local-only
  (the id `""` in `encore.app` while it runs, gen's file put back afterwards), so the tier needs no login to the engine
  vendor's cloud.
- 7ebd2cf: A service's compiled migrations are committed, and an Encore deploy applies exactly the committed SQL (STA-2788). `stackra gen` still writes `.stackra/migrations/*.sql` and the Encore copy in `stackra-encore/<member>/migrations/`, but both are now committed output, like `stackra.manifest.json`: `stackra gen --check` fails on a changed, missing or leftover file, a write run removes leftovers in both folders, and a manifests pass no longer deletes them. Runway's Encore Cloud deploy ships those files as the source commit holds them and refuses a working tree whose gen wrote different, extra or missing SQL, so the SQL a pull request shows (and Squawk lints) is the SQL Encore runs. `stackra db migrate` holds a release to the same rule: on preview, staging and production, inside a git checkout whose `.stackra/migrations` differs from the commit (a changed, staged, deleted, untracked or ignored `.sql` file), it refuses with exit 1 before it connects; dev and test apply the stream as gen wrote it, and outside a checkout the shipped stream applies. To adopt: stop ignoring `**/.stackra/migrations/` and `**/stackra-encore/*/migrations/` in `.gitignore` (see Stackra's own), run `stackra gen` in every service and commit the compiled migrations before the next deploy; until then the deploy refuses.
  
  A package with migrations of its own also commits and ships their compiled SQL, `src/node/database/compiled-migrations/<module>_<NNNN>_<stem>[_<step>].{up,down}.sql`, each step byte for byte as a host service's stream holds it, checked by `stackra gen --check` the same way. A host's gen refuses a declared package installed from a registry whose shipped SQL differs from what its migrations compile to in the host (`migration_package_drift`), so the SQL a host applies is the SQL the package committed and Squawk linted; a package that ships no such folder (an earlier version) is compiled as before.
  
  `stackra validate --repository` accepts `tools/scripts/squawk-baseline.jsonc` as JSONC (`MUST_STAY_JSONC`): its reader, the Quality Gate's dependency-free `squawk-baseline.mjs`, has no YAML parser.
- acb536d: The coverage floors now run. `stackra check --with-tests` (and so `stackra verify`) adds a `coverage` phase after
  `test`: `turbo run test:coverage`, one finding per member below its floor. `stackra test --coverage` measures a
  member's unit tier (`turbo run test:coverage` at the workspace root), and `stackra new service` writes a
  `test:coverage` script and `@vitest/coverage-v8`, so services join the coverage gate (ADR 0182 decision 2).
- 9648943: `stackra db migrate` takes `--release <id>`, the release the run applies (the deploy's version or commit), and passes it to the member's `@stackra/database` runner, whose contract-step release gates compare it; without it the command names `STACKRA_RELEASE`, else the commit the member's checkout is at (`git rev-parse HEAD`, the commit `stackra deploy` ships), so a deploy that runs it in its checkout passes a release by default (STA-1406, ADR 0159 decision 3). The chain is `migrationRelease(option, io, env)`, new in `@stackra/console`, and the member console's `db:migrate` in `@stackra/database` uses it too, so both name the same release. The `DatabaseRunner` type's `migrate` options gain `release?`. Operators: pass `--release <version or commit>` (or set `STACKRA_RELEASE`) in your release step when it runs outside a git checkout; the default `stackra db migrate` in a deploy's checkout does this for you.
- f697ee7: A coding agent can now look at the local database the way the app reads it (STA-2906). Three read-only inspections in
  `@stackra/database/node` (`describeSchema`, `queryInScope`, `migrationStatus`) back the new `stackra db:schema`,
  `stackra db:query <scope> <sql>` and `stackra db:migrations:status` commands, which `stackra mcp` serves as the
  `db_schema`, `db_query` and `db_migrations_status` tools. `db_query` runs one SELECT in a READ ONLY transaction as the
  app's role, with `app.tenant_id` set to the tenant's scope id given for that transaction only, a row limit (100, at most 1000) and a
  statement timeout, so a table under row-level security answers that tenant's rows instead of none. It refuses a role
  that can bypass row-level security (pass the service's runtime role with `--role` on a superuser connection), a query
  that calls `set_config`, and a second statement (the query runs on the extended protocol). Every inspection reads local
  dev and the testbed only: `STACKRA_ENVIRONMENT` must be `dev` or `test`, and in dev the connection must reach this
  machine; with no `DATABASE_URL` set, the CLI asks the delivered, pinned engine for the member's local database.
  `db:migrations:status` takes no lock and creates no table, and flags a migration edited after it ran. A `.mcp.yaml` now
  fails on a separate local Encore server (`separate_encore_server`, ADR 0334 rule 8): `stackra mcp` is the one Encore
  path. Remove an `encore` entry that runs `encore mcp`; the remote `encore-cloud` entry stays. The proxied
  `runtime_query_database` now says in its description that it runs with no tenant set, so a table under row-level
  security answers no rows there, and points to `db_query`.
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
- 7277585: The code `stackra new action`, `stackra new query` and `stackra new model` write now matches the template's `notes`
  example and passes the app's own checks unchanged (STA-3474):
  
  - A `create` action requires its idempotency key (`Idempotency.Required`), as a create is not idempotent by itself.
    `update`, `delete` and other verbs keep an optional key.
  - An action of another verb takes `--collection` to act on the collection instead of one row: no id in its input,
    `POST /<models>/<verb>` by the endpoint convention, and it answers how many rows it acted on. Without the flag it
    still loads one row by public id (`PUT /<models>/:<model>Id/<verb>`).
  - A list query's input declares `limit` (1 to 100, 20 by default) and `cursor` itself instead of extending
    `CursorInput`, whose rules gen does not carry over from a published base.
  - Actions and queries hold their service in an explicit field set after `super()`, not a parameter property.
  - The generated tests no longer reject with `new Error`. Their stand-in services record what they were asked.
  - The generated docs use the right article ("an audit entry").
  - `--fields` takes two more types. `json` makes a `jsonb` column typed `Json`. `enum(<a>|<b>)` writes the model's
    `Enum.of` file in the module's `enums/` folder and a `t.enum` column. The action and query scaffolds read both kinds
    back from the model.
- 4025acd: `stackra new app:console`, `app:docs`, `app:mobile` and `app:desktop` make a working member in an app made by
  `stackra create` (STA-3470). The app takes the product's name, as `stackra new package` gives it (`--scope`, which
  the app kinds now take too, else the app's own `stackra.scope`, else the root runway's `product.key`), and a member
  rendered into a product carries none of core's repository links. A created app's `pnpm-workspace.yaml` lists no
  `apps/*`, so the first `new app:*` adds it to `packages` after the last glob, keeping the file's comments; `--dry-run`
  writes nothing and says it would. A `!` glob that excludes the new member is refused with the glob named. oxfmt formats
  the member with the target's own install and config when the target has one. When the root runway already turns on a
  console surface, `app:console` notes that the shell line serves the services' resources with no app member; in a
  product, `app:mobile` and `app:desktop` note the app id to set before the first build. The app templates name their
  package through a new `{{PACKAGE}}` token, and the mobile template's Metro config and ambient types carry the file
  contract docblock.
- 06dfe27: `stackra explain <code>` explains any code gen, `stackra check` or Runway prints: its cause, its fix, a link to its section of the error-code reference and the command that shows the finding again (`--json` for the data). A `stackra check` finding pasted as printed, `<tool>/<rule>` (`repo-checks/imports`), explains its rule. A mistyped code exits 2 with the closest codes. The local developer MCP serves the same command as its read-only `explain` tool (STA-2891).
  
  Every gen finding now prints a third line, `  docs: <link> (stackra explain <code>)`, linking the code's section of the reference. `@stackra/gen` exports the catalogue behind it: `ERROR_CODES` (copied from the reference page by apps/docs `pnpm error-codes:write`, and checked against it), `ERROR_CODES_PAGE`, `errorCodeEntry`, `errorCodeDocs` and the type `ErrorCodeEntry`.
  
  `@stackra/console`'s `ConsoleConfig` takes an optional `docs`: the link an error screen (and `--json` error) shows when neither the error nor its command names one. `stackra` sets it to the troubleshooting page, so every `stackra` command error carries a docs link.
- 7782802: Run a member's own console commands at the top level: `stackra db:status --json` runs what `stackra console <member> db:status -- --json` ran, with the flags as typed. `stackra` reads the commands each app, service and worker declares in its committed `stackra.manifest.json` (never a package's, whose commands run in its host) and adds them beside its own, so the console's command list (`stackra -n`; the bare `stackra` is the front door's page) shows them under a heading per member and help, Tab completion and "did you mean" know them. When several members declare a name, the command runs in the member you stand in; elsewhere a terminal asks which one and a run with no terminal exits 2 naming the members and `stackra console <member> <command>`. `stackra`'s own commands keep their names, the first lone `--` is dropped as `stackra console` drops it (`stackra db:status -- --help` shows the command's own help), and a line that names a `stackra` command reads no manifest. A member's console, by either form, now runs in the member's folder (or in the folder you stand in inside it), so a command whose default folder is the current one, `db:status --cwd`, acts on its member from the workspace root.
  
  **Behaviour change**: `stackra console <member> <command>` used to run in the folder you typed it in. Run from outside the member, it now runs in the member's root, so a relative path argument typed at the workspace root (`--out report.csv`) resolves inside the member instead of where you typed it. Pass an absolute path (`--out "$PWD/report.csv"`) or run the command from inside the member to keep the old meaning.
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
- b1892d8: `stackra create` no longer blames the app's git hooks when the first commit fails because git has no user identity
  on the machine (no `user.name` or `user.email`, such as a fresh build box, where git exits 128 with "unable to
  auto-detect email address"). It now says git has no identity, and the next steps print
  `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"` before the commit
  to run again. The hooks message stays for a commit a hook actually refused (STA-3462).
- cd37906: `stackra eas-preflight` with no step, an unknown step, or `record` without a known `--platform` is now a usage error
  (exit 2) that names the `stackra eas-preflight` usage; it exited 1 with the old `pnpm eas:preflight` text. The README
  now lists `create`, `dev token`, `dev secrets init`, the `db` commands, `console`, `audit verify`, `constitution` and
  `row-security-declarations`, the flags the matrix found undocumented, the global flags (`-V` is the version, `-v` is
  verbose), what `--json` does on a streaming command, and every exit code (3 for `mobile onboard`, 73 and 75 for
  `testbed`, the deliberate 0 of the retired spec commands) (STA-3462).
- 85d54d4: `stackra create --licence` is the licence flag, written as Stackra writes the word everywhere else
  (`STACKRA_LICENCE_TOKEN`, `skill-licences`, the docs). `--license` stays as its alias, so every call written with it
  still runs; the two given with different values exit 2 before anything is written. The `--profile` option of
  `db seed`, `seed-pack`, `testbed` and `eas-preflight` now says in `--help` which profile it means (a seed, AWS CLI or
  EAS build profile; `create`'s already says starter profile), and the README has a table of the four meanings
  (STA-3462).
- 40b871e: `stackra new service` and `stackra new package` now write files that already pass the app's own
  `oxfmt --check .` (STA-2869). Before, a new member failed the starter's formatter check on four files until someone
  ran `pnpm format`: devDependencies were out of order (the `--data` test peers came after `vitest`), turbo.jsonc was a
  single line over 100 columns, and README.md and AGENTS.md were not wrapped the way the starter's
  `proseWrap: "always"` wraps them. Now dependency maps and keywords are written in oxfmt's package.json order,
  turbo.jsonc has one key per line, Markdown paragraphs are wrapped at 100 columns whatever the description's length,
  and the package AGENTS.md table is aligned. A unit test formats every written file with oxfmt and the starter's
  options, and fails if any file would change. A member written before this release still differs from the template
  under `stackra new --over`; run `pnpm format` once to clear it.
- 030d798: Four fixes from the 0.34.0 CLI test run (STA-3462).
  
  - A prompt whose input ends before it is answered (a terminal that went away, or a script that feeds fewer answers
    than the run asks for) now exits 2 with `No answer to "<question>": the input closed`, instead of exit 13 and
    Node's "unsettled top-level await" warning. The new `PromptInputClosedError` (a `UsageError`) is exported from
    `@stackra/console`, and the prompt shows the cursor again. `terminalPrompter` does the same.
  - `stackra mcp` answers every request it already received when its input ends, so a client that pipes its requests
    (`printf … | stackra mcp`) gets the `tools/list` answer before the server exits. A last line without its newline
    is read too. SIGTERM or SIGINT still stops it at once, even while it finishes those answers; `connectMcp` takes
    an optional abort signal for this.
  - `stackra console <member> <command>` and a member command run at the top level keep the module runner open until
    the command settles, so a command that imports a module while it runs no longer fails with "Vite module runner has
    been closed".
  - `stackra encore:prepare` runs only in a service (a `stackra.config.ts` that calls `defineService`). At the
    workspace root, or in an app, package or worker, it refuses and writes nothing; before, it pinned a runtime
    package in the root package.json.
- 7ea7091: The README documents `stackra create`: a row in the Commands table and a New apps section with what the command does,
  where the starter comes from and every option (ADR 0515). A test now fails when a `create` option is missing from that
  section or the section names one the command does not have.
- 9b9832c: `stackra consumer-gate --product scaffold` runs `stackra create` and `stackra new service` with core's own CLI again
  (STA-3462). The new app pins `@stackra/cli` but the gate installs it only later, from the packed tarballs, so the
  front door refused `new service` ("this app pins @stackra/cli ... but has not installed it"). The scaffold steps now
  run with `STACKRA_DELEGATED=1`, the documented way to force the launcher's own copy, and a gate step can pass its own
  environment variables through `ConsumerGateDeps.exec`.
  
  A step's log file name now turns `:` into `-` as well as `/` (`test:int/example` writes `test-int-example.log`), since
  actions/upload-artifact refuses a path with a colon and the CI job lost every log with it.
  
  `stackra new service --data` writes full purpose sentences on the example `Note` model and its migration's `up`,
  so a new app's `validate` (repo-checks doc-standard, ADR 0007) no longer flags them.
- 739d006: `stackra consumer-gate` keeps the scaffold service's dependency map sorted when it adds the matrix
  `dependencies` (STA-3462). It appended them after the map `stackra new service` writes, so `@stackra/actions`,
  `@stackra/iam`, `@stackra/queue` and `@stackra/scheduler` followed `zod` and the gate's own `format` step failed on
  `services/gate-example/package.json`. The names are now merged in code-point order, as `pnpm add` writes them and as
  the app's `oxfmt --check .` expects.
- 9e78b9a: `stackra create` no longer reports green while the new app fails its own checks (STA-3476). After the type-check and
  the tests, it now runs the app's own `validate` script when the app has one: the config, structure and docs checks
  that `pnpm verify` runs without code. A finding is a warning, not a stop. The app still builds and runs, so the folder
  is still committed, but the run shows what the checks found and the next steps name `pnpm run validate`. `--no-check`
  skips this step together with the type-check and the tests.
- c2c1b23: New workspaces and console apps map `@stackra` to the registry's main host, `https://npm.figentra.com/` (STA-2892).
  The registry keeps answering on `https://npm.stackra.figentra.com/`, permanently, and names tarballs on the host a
  request came in on, so an existing `.npmrc` or lockfile keeps working. `stackra doctor` probes the main host and the
  host the workspace `.npmrc` names.
- 06b5fea: The entity of a model field typed through the `@Field(zod)` hatch now takes its ORM type from the field's migration column, not always `json`. The migration owns the column type (ADR 0159), so `t.string`, `t.enum` and `t.uuid` columns are `string`, `t.integer` is `integer`, `t.bigint` is `bigint`, `t.decimal` is `double`, `t.boolean` is `boolean`, `t.timestamp` is `datetime` and `t.jsonb` stays `json`. A hatch with no column found keeps `json`.
  
  Before, the ORM stored every hatch value JSON-encoded, so a date like `"2026-11-01"` was written with its quotes. GEO's `varchar(10)` column and any `t.enum()` column with a check constraint refused every such write, in production too. In core the same latent bug sat on `StoredView.sharing` and `StoredView.layout` (panel) and `AuditLogEntry.outcome` (access-log); their committed `src/node/entities.gen.ts` now type them `string`.
  
  Gen prints one `info` line per hatch field whose type is taken from its column, for example `info hatch_column_type AuditLogEntry.outcome: stored as string, from t.enum() in <migration file>`. It is a notice: it never blocks and is not counted among the warnings.
  
  `hatch_column_unmapped` is the one refusal: a hatch whose column is added with a method that has no ORM type (`t.tsvector`, `t.point`, `t.polygon`, `t.line`). It names the model, the field and the migration, and blocks at once.
  
  A bump can change `entities.gen.ts` for such fields in a member that passed gen before (`json` becomes `string`, `integer` and so on); regenerate and commit it. A member with a hatch field on an unmapped column can also surface `hatch_column_unmapped`.
- aeef5a4: `stackra mcp` ends on SIGTERM and SIGINT. A client stops a stdio MCP server with a signal, but the server kept reading standard input after the console kernel had already answered the signal, so the process stayed running (it left a process behind on every client shutdown) until stdin closed. `CliContext` now carries the run's abort `signal` (`runBody` passes the command's), `serveLocalMcp` takes it and closes its input on abort (resolving and closing the engine tools proxy as a disconnect does), and `stackra mcp` exits 143 on SIGTERM and 130 on SIGINT within milliseconds.
- 70d2a01: `stackra new` in an app created before `stackra create` wrote `stackra.scope` no longer names its members in
  `@figentra` (STA-2890): without `stackra.scope`, the scope of the root package's own name counts when it is not a
  first-party scope (`@stackra`, `@stackra-pro`, `@figentra`), before the root runway's `product.key`. So `stackra new
  service orders` in an app whose root package is `@acme/platform` writes `@acme/service-orders`. `--scope` and
  `stackra.scope` still win, an invalid `stackra.scope` is still ignored, and a Figentra product repository (an unscoped
  or first-party root package) keeps the ADR 0349 names.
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
- 824c763: The repository checks now know whether they run in the Stackra core repository or in an app made by
  `stackra create` (STA-3462). In an app, `stackra validate --repository` and `stackra duplicate-exports` compare only
  the app's own packages, without core's `ALLOWED` and `PENDING` lists; the architecture map is skipped (it is core's
  docs map); the test markers are checked once the app keeps `tools/scripts/test-markers.yaml`, and a committed `.only`
  is a finding either way. Each skipped rule is a
  `note:` line and is listed under `skipped` in the `--json` data, so a fresh app of any profile no longer fails with
  core's own findings. `stackra architecture-map` skips in an app, `stackra skill-licences` skips an app that keeps no
  `.agents/skills/.licences.yaml`, and `stackra duplication` explains how to add jscpd when an app does not install it
  (in core, a missing jscpd is one clear error line instead of a spawn crash).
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
- Updated dependencies [b219753]
- Updated dependencies [76c533c]
- Updated dependencies [16e6993]
- Updated dependencies [030d798]
- Updated dependencies [7ebd2cf]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [452d2d1]
- Updated dependencies [9648943]
- Updated dependencies [c2c1b23]
- Updated dependencies [a9ec0c3]
- Updated dependencies [9177338]
- Updated dependencies [06b5fea]
- Updated dependencies [a9ec0c3]
- Updated dependencies [ef01538]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [aeef5a4]
- Updated dependencies [22c9a21]
- Updated dependencies [252effa]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [e8a6e11]
- Updated dependencies [a3bb49a]
- Updated dependencies [901e269]
- Updated dependencies [4f170a1]
- Updated dependencies [4e996d1]
- Updated dependencies [06dfe27]
- Updated dependencies [1f9406f]
- Updated dependencies [f8dea3a]
- Updated dependencies [470da06]
- Updated dependencies [7bd3f65]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [35891b9]
  - @stackra/repo-checks@0.35.0
  - @stackra/app@0.35.0
  - @stackra/agents@0.35.0
  - @stackra/console@0.35.0
  - @stackra/runway@0.35.0
  - @stackra/skills@0.35.0
  - @stackra/mcp@0.35.0
  - @stackra/gen@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/support@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- afb5e90: `stackra check` fails closed in CI: a phase whose tool is not installed now fails the run with a `not-run` finding that
  names the tool and how to install it, instead of a silent skip. CI is `CI` or the variable of any common CI service
  (`GITHUB_ACTIONS`, `GITLAB_CI`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `CIRCLECI` and others), or `STACKRA_CI`.
  `--allow-skip <phase,…>` (also on `verify`, `code:check`, `code:fix`) allows the skip; the phase's row then reads
  `skipped by --allow-skip`, a line after the table lists those phases, and the phase carries one `allowed-skip` warning
  so `--format json` and the GitHub annotations report it too. `check --list` keeps `--allow-skip <phase>` on the row it
  names. "Not installed" is a typed mark on the phase outcome, not its wording. On a developer machine a missing tool is
  still a skip shown in the table.
  
  Compatibility: a CI job whose image lacks a tool the gate uses (oxfmt, cspell, gitleaks, oxlint, turbo) now fails;
  install the tool or add `--allow-skip <phase>`. Runners that set only `TF_BUILD` or `JENKINS_URL` (no `CI`) now count as
  CI too.
- 9663c65: `stackra create` makes an app that is right on day one:
  
  - It starts the git repository before the install, so the install's hook step finds `.git` and the app has its git
    hooks before its first commit. When the install left none, it runs the app's own `lefthook install`; if that fails
    too, the next steps name the command.
    The first commit therefore runs the app's pre-commit and commit-msg hooks (format, lint, secret scan, spelling, the
    message check), as every later commit does; `--no-check` does not skip them. If they refuse it, `create` says so
    and names the commit to run again.
  - It formats what it and `stackra gen` wrote with the app's own `format` script before the first commit, so a name the
    rename put into a table keeps the app's own `format:check` passing. A failed format only warns.
  - The rename runs in one pass: a name or scope that holds the starter's placeholder (`acme2-shop`) comes out as itself.
  - The app's spelling list learns its name, product key and scope, so a scope that is no dictionary word passes the
    app's own spelling check.
  - It asks for a one-line description, a licence (`UNLICENSED`, `MIT` or `ISC`), an author and a repository (a GitHub
    handle, `owner/repo` or a git URL), each also a flag (`--description`, `--license`, `--author`, `--repository`), and
    writes them into the root `package.json` (with `homepage` and `bugs` for a GitHub repository, a browser link
    included) and the licence file. An author given for an open licence becomes its copyright holder, and a new licence
    also updates the root `NOTICE`. Every default keeps what the starter ships, so a run with no terminal asks nothing
    it requires.
  - It records the app's npm scope as `stackra.scope` in the root `package.json`, and `stackra new` names a new member
    under that scope when `--scope` is not given. Repositories without `stackra.scope` are named as before.
  - The next steps are the app's own scripts (`pnpm run doctor`, not `stackra doctor`) and name no engine.
  - It renders `.claude/launch.json` and the `dev: …` tasks of `.vscode/tasks.json` from the app's own runways right
    after writing the files, as `stackra gen` does.
  
  `stackra gen` (and the launch file check of `stackra validate`) now writes one more server when the repository has a
  service and its root runway's `dev` environment names `infra.gateway.port`: `<project>-api`, the app's `pnpm run dev`
  on that port. A services-only app used to get an empty launch file, so Claude Code found no server to start.
  Repositories without a dev gateway port keep their files as they are.
- b052b6b: `stackra dev` starts the dev compose before the member: it writes `.stackra/dev/compose.yaml` (and
  `compose.shared.yaml` for `perLane: false` blocks, ClamAV by default) from the root runway's
  `environments.dev.infra` and runs `docker compose up --detach --wait`, so Valkey, SeaweedFS, Mailpit, ClamAV and
  otel-lgtm are healthy before `encore run`. The member's run gets their variables unless the shell or
  `.stackra/dev-secrets.json` sets them; SeaweedFS's placeholder AWS key pair only when the run has no AWS credential of
  its own (key variables, `AWS_PROFILE`, a web identity, `~/.aws/credentials` or `~/.aws/config`). `--opt-in <name>[,<name>]` adds `when: opt-in` blocks and `--no-infra` skips the
  step; `stackra dev secrets init` lists the names the dev compose provides apart from those that need a value
  (STA-2664).
  
  Compatibility: a root runway that already lists containers under `environments.dev.infra` now has `stackra dev` start
  them with Docker (member and root runs) and stop when Docker cannot; pass `--no-infra` to skip the step. A runway with
  only `gateway` and `postgres` runs no Docker, as before.
- 5ef9f71: `stackra`, `stackra --help` and `stackra help` fit the workspace they run in (STA-2872). Outside the Stackra core
  repository the page leaves out that repository's own checks (cycles, duplication, doc-standard, the testbed, the
  consumer gate, …); everywhere it leaves out what scripts and agent clients run (`mcp`, `mcp exec`, `mcp sync`,
  `agents sync`, `agents check`) and the commands that act on something the workspace lacks: smoke, preview serve,
  mobile onboard, `eas-preflight` and `app-native-deps` without the surfaces or mobile app they need, seed-pack without
  `seed-packs/`, and the search, settings, audit and operator commands without their package. A last line counts what
  was left out, and `stackra help --all` (or `stackra --help --all`) lists every command. Nothing is hidden: each command
  still runs by name, shows its own `--help` and stays in `stackra --help --json`.
- 3b8cf0b: `stackra` is the one front door of a created app (A45). New task commands answer every root script that ran a tool:
  `stackra install` (`i`), `format`, `format:check`, `spell`, `lint:root`, `test:int`, `test:coverage`, `test:e2e`,
  `secrets-scan` and `clean`; `build`, `typecheck`, `lint` and `test` at the workspace root now run the same table. Each
  prints the exact command line before running it, passes the words after `--` to the tool and exits with the tool's
  code. A task's tool comes from the workspace root's own `node_modules/.bin` only (pnpm and gitleaks from the system
  `PATH`); a missing tool is one line and exit 127. An app replaces a wrapper task's tool under `package.json`
  `stackra.tasks.<name>` (a list of words); the program must be a tool in the root's `node_modules/.bin`, and a path,
  `stackra` itself (by name in any case or by real path), a shell, `env` and script runners are refused. `stackra x
  <tool> -- args` runs a tool from the app's own `node_modules/.bin`, exactly as typed, and refuses a tool the app has
  not installed, a path or flag-like name, and the CLI itself judged by the file. `stackra check --list` (and `verify
  --list`, `--format json` or `--json`) prints the gate's steps from the one `CHECK_PHASES` definition, each row with the
  flags that scope it (`--fix`, `--affected`, `--base`), so CI can read it instead of copying it. The `stackra` binary is
  also the launcher: installed once globally, inside an app it hands the command line to the app's pinned
  `@stackra/cli` and says so when the versions differ (`STACKRA_DELEGATED=1` keeps the launcher's own copy). It looks
  only up to the app's root, refuses a copy whose bin leaves its package, and in an app that pins the CLI without
  installing it runs only `install`, help and `--version`. `stackra`, `stackra --help` and `stackra help` group the
  commands as Tasks, Tools and Project and never name the engine; `encore:prepare` is now hidden and its help names no
  engine.
  
  Compatibility: no command or script is renamed. At the workspace root `stackra build|typecheck|lint|test` now print
  their command line first (one extra line on standard output, which a caller that parses it will see), accept tool
  arguments after `--`, and need turbo in the root's `node_modules/.bin`; they never read `stackra.tasks`, and root
  `stackra start` keeps its plain fan-out. In a member they run as before. `encore:prepare` still runs by its name but no
  longer appears in lists, completion or suggestions. `stackra --help --json` is unchanged (the console's full list); the
  text page is the new grouped one. Windows runs through WSL2 (tools start without a shell, so native `.cmd` shims do
  not start).
- c0b0920: `stackra new service` writes the minimal member `runway.yaml` the template ships (A55): an editor schema line
  pointing at the installed `@stackra/runway/schema/service.json` (two folders up, so it works offline and matches the
  installed version), the house header, `version: 3`, `environments: {}` (the one key the schema requires) and a
  commented example of a dedicated cache, a secret name and production sizes. The empty `requires: {}` and
  `secrets: []` keys are gone: every reader already treats an absent key as empty, so nothing changes at run time. A
  test holds the output byte for byte to a fixture, so the scaffold and the template's copy cannot drift silently.
  
  Compatibility: `--over` still never rewrites an existing `runway.yaml`; only new services get the new file.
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
- a652bc6: `stackra doctor`, `stackra dev --tunnel` and `stackra new service` no longer send people outside Figentra to
  Figentra's own tools and repositories. Doctor finds a tool on `PATH` itself instead of running `which`, so it works on
  Windows (the `Path` key and `PATHEXT` extensions), where every tool used to read as installed (there was no `which` to ask). The network row's fix
  names the connection, a proxy, a VPN or a firewall instead of one VPN product; the `@figentra` registry row says to add
  a read token for the registry to the user-level `~/.npmrc`; the secrets rows are `sops CLI`, `Google login for sops`
  and `secrets checkout` (renamed from `figentra/secrets clone`, still under `STACKRA_SECRETS_DIR` or
  `~/.stackra/secrets`). `stackra dev --tunnel` asks for `CLOUDFLARE_TUNNEL_TOKEN` in the environment, set for that one
  run, and a new service's `runway.yaml` header says secret values come from your secret store through runway.
  
  A starter profile in `stackra.starter.yaml` can now list `exclude` globs: files its `include` globs match that
  `stackra create` leaves out (the starter repository's own release or approval workflows). An overlay is still written
  over an excluded path.
- aeb5cee: `stackra agents sync` now writes every AI tool's files from `.agents/` (it wrote only `.mcp.json`) and
  `stackra agents check` fails on drift in any of them. `stackra constitution` writes `.agents/constitution.md` (was
  `.flow/constitution.md`).
- dcc2453: `stackra validate --repository` now checks the tests that do not always run (ADR 0182 decision 4, the flaky-test
  quarantine). Every `skip`, `todo`, `fixme`, `fails`, `skipIf` and `runIf` marker (and `xit`, `xdescribe` and node:test's
  `{ skip }` / `{ todo }` options) must be listed in `tools/scripts/test-markers.yaml`: an environment gate under `gates`
  with its reason, a flaky or broken test under `quarantine` with its Linear issue, reason and an `until` date at most 30
  days out. An unlisted marker, an ended or too-long quarantine, a listed entry no marker matches and a committed `.only`
  are findings.
  
  The same command applies the shared-box rules to every test file: binding a literal port, a fixed `*_PORT` constant,
  and a write to a fixed `/tmp` path, a fixed name under `tmpdir()` or the real home folder are findings. A deliberate
  exception carries `// shared-box: <reason>` on the line or the line above. A repository without the list file has no
  gates and no quarantine, so its markers are findings until they are listed.
- c344c82: `stackra dev --surface console` serves a Stackra line's console end to end (A50, ADR 0515 decisions 4 and 5): after
  gen it builds that surface from the installed `@stackra/stackra-console` and gen's bundle (`buildProduct` with the new
  `surfaces` and `stackraVersion`), serves it on `127.0.0.1:3710` (`previewServe` with the new `intercept`) with
  `POST /__stackra/dev/sign-in` in front, and prints the console line. The one-time code is issued only in `dev` and
  never under `--tunnel` (nor exchanged there), judged by the socket's address (never a forwarded-for header) and a
  loopback `Host`, printed only to a terminal and never logged; the token is the seeded dev user's. `stackra build
  --product` builds an app on Stackra's lines alone under `@stackra`, pins a Stackra line the app has not installed to
  this release, and `STACKRA_LINE_OWNER` moves to `@stackra/runway`. gen removes the surface bundle files of a service,
  resource or surface that is gone, and a refused bundle's.
- f6feca4: `stackra dev` plans a Stackra line's console with no flag (A50, ADR 0515 decision 4): `planDevSurface` takes the
  `@stackra/stackra-console` the app installs (refusing one outside the surface's major, or none), to be served on
  `127.0.0.1:3710` by the CLI itself. `devSignInCodes` issues the one-time codes the console opens with (decision 5):
  single use, five minutes, exchanged for a dev token only from a loopback address, never issued under `--tunnel`;
  `consoleSignInUrl` puts the code in the URL fragment the console line reads and strips.
- ad7feef: The console of a created app is written by gen (A50, ADR 0515 decision 3). `emitSurfaceBundle` (`@stackra/gen`) builds
  the bundle of a surface on a Stackra line from the services' committed manifests: `resources.ts` and the clients its
  pages read (as an app's `emitResources` and `emitClients` write them, the clients beside it instead of
  `#stackra/clients/*`) and `bundle-entry.ts`, whose default `register(shell)` registers the panel pages, the recorded
  resource trees, the resources' routes and a navigation link for each resource with a `navigation` entry, then each
  surface package's `./console` entry. `stackra gen` at a workspace root with a root runway writes it into
  `.stackra/surfaces/<surface>/` (`writeSurfaceBundles`); `--check` skips it, as the folder is never committed.
- b47504a: `stackra dev --surface` reads a surface on a Stackra shell line (A50, ADR 0515): `surfaces.<s>.shell:
  stackra/console@0` may name no `packages` (gen writes its bundle from the services' recorded resources), and the
  surface's `delivery` (`edge` or `static`) is read and any other value refused. `lineScope` answers `@stackra` when every
  line the root runway names is Stackra's and nothing else names a scope, and the new `scopeOfLine(owner, scope)` keeps
  `@stackra` for a `stackra/*` line (one scope per owner, ADR 0481 amendment of 2026-12-04).
- 3d99f09: `stackra create` asks where staging and production run (STA-2896). `--region` (or the question) takes an AWS or Google
  Cloud region id such as `us-east-1` or `europe-west1`, or a preset (`me`, `eu`, `ksa`), and writes it into the new
  app's root runway: each environment's `region` and `regions`, the root `regions` entry, `targets.encore-cloud.cloud`
  and the deprecated `providers.aws.region`, keeping every comment. `--yes` keeps the starter's own region and, like the
  question's default, still writes it on staging and production, so the new app passes `runway validate`; a name that
  is no region is refused before any file is written.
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
- 4c3ca31: Stackra brings its own engine. `stackra dev` in a service and the new `stackra engine fetch` download the vendor's
  official engine release for the one pinned version (`ENGINE_VERSION`, exactly 1.58.10) into a per-user cache
  (`~/.cache/stackra/engine/<version>/`, `$XDG_CACHE_HOME/stackra/engine/<version>/` or
  `$STACKRA_ENGINE_CACHE/<version>/`), check its SHA-256 against a table pinned in the CLI source, unpack it from the
  same file handle, check its version, and run only that copy, never an engine on `PATH`, with telemetry off. The
  delivery is atomic (download, verify, unpack, rename, record last), resumes a download that stopped or stalled, stops
  one that grows past any engine's size, downloads once when two runs start together, refuses a bad checksum naming both
  hashes, and says what to do when the cache is empty and there is no network. The cache folders must belong to the user
  and not be writable by others, and the unpacked binary is checked against its recorded hash before its first use in a
  run. `STACKRA_ENGINE_HOST` names an https mirror; `STACKRA_ENGINE_BINARY` runs a developer's own binary, with a warning
  on every run and only at the pinned version. A created app may name the version in its root package.json as
  `stackra.engine`; `stackra.encore` is still read for this release and is deprecated, and both keys set to different
  versions are refused. A different version there, in the default catalog or in a service's own `encore.dev` is refused,
  naming both. `stackra doctor` no longer asks for the engine on `PATH` or in `mise.toml`: it reports the delivered
  engine, the app's pin, other engines on the machine (information only) and the program holding the engine daemon's
  port.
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
- 3f8ee6b: `stackra mcp exec` keeps MCP server secrets off argv (STA-1617). Name each secret with
  `stackra mcp exec --env NAME[,NAME…] -- <command>`: sops decrypts it into the server's environment, where the server
  reads it, so no value shows in a process listing. A `$NAME` reference on the server's command line is now refused by
  `mcpExecCommand` and by the `.mcp.yaml` check (new issue code `secret_on_argv`); `McpExecOptions` gains `secrets`.
  Migrate `--api-key $X` to `--env X --` (the server reads its environment), and a header token to mcp-remote's
  `--header-file` with a `${X}` placeholder. The repository's secrets rule (`.agents/rules/secrets.md`) says the same.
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
- f63e513: `stackra new` adds the pieces of a feature inside a service: `module <key>` (a module with its first model), `model <name> --module <key> [--fields title:string,notes:text?]` (the model with a free public id prefix, its create migration and a PGlite test, its `CrudService`, view schema and Permissions class), `migration <add-...> --module <key> --fields ...` (the next migration adding nullable columns, with the same fields on the model), `action <verb>-<model>` and `query <verb>-<model>` (with their schemas, a unit test, and the action's permission added at L2). In a service that runs `@stackra/tenancy` a new model is tenant-owned, or global with `--global`. Each kind declares the packages its files and gen's wiring import, formats what it wrote with the workspace's oxfmt, refuses before writing anything when a file exists, and takes `--dry-run`; the output passes `stackra gen` strict (STA-2855).
- 601c9a3: Stackra supports macOS, Linux and Windows through WSL 2, and says so (STA-2899). `stackra doctor`, the quick check of
  `stackra dev` and the machine check `stackra create` runs now open with a "supported system" line: a warning on native
  Windows (run `wsl --install` and work inside the distribution) and on WSL 1 (`wsl --set-version <distribution> 2`),
  never a failure. The two process runners, `runProcess` in `@stackra/cli` and `NodeProcessRunnerDriver` in
  `@stackra/console`, start tools through cross-spawn, so on Windows a `.cmd` shim such as `pnpm.cmd` starts by its bare
  name with every argument escaped for cmd.exe, instead of `stackra create` failing at "Installing with pnpm" with exit
  127; elsewhere nothing changes. `runProcess` leaves one `PATH` key (Windows spells it `Path`), so the
  `node_modules/.bin` folders still come first. `stackra new` writes a `clean` script that runs under any shell (`node -e`
  with `rmSync`, no `rm -rf`), the scaffold formats through cross-spawn, and `stackra-console create` installs through the
  process port.

### Patch Changes

- 687191a: `stackra create --scope @figentra` no longer writes `stackra.scope`, so `stackra new` in a new Figentra product keeps
  naming members `@figentra/<key>-service-<name>` from the runway's product key (ADR 0349). Every other scope is written
  as before.
- 27026b1: `stackra check`'s format phase no longer passes when oxfmt exits 2. The phase always passes
  `--no-error-on-unmatched-pattern`, so oxfmt answers 0 when nothing is left to check; exit 2 means a file it could not
  parse, which now fails the phase with an `exit` finding next to any file oxfmt listed as not formatted.
- dfcbaa6: `stackra gen` writes `.claude/launch.json` and the `dev: …` tasks of `.vscode/tasks.json` in the formatter's exact
  layout (gen's `formatJson`, as for the manifests): a short array such as `runtimeArgs` stays on one line. A freshly
  created app's `stackra check` no longer fails its format phase on gen's launch file. A file whose content is current is
  still never rewritten.
- 6b6258e: `stackra new service` writes no `Owner: release-operations` line into the member's `tsconfig.json` and `turbo.jsonc`
  headers (A37): the house header has no owner field.
- 3427e31: `stackra doctor` and `stackra create` refuse a Stackra scope that would install from the public npm registry, where
  anyone can publish under that name (ADR 0453). The doctor reads the package manager's effective config (`pnpm config
  get`) for `@stackra`, and for `@stackra-pro` when the workspace uses it, and fails the new `<scope> scope mapped` row
  when the scope is unmapped or mapped to a public registry (npmjs, Yarn, npmmirror, GitHub Packages), printing the exact
  `.npmrc` line to add; a scope mapped to another host is a warning. `stackra create` writes both scope lines, refuses a
  starter `.npmrc` that maps a Stackra scope to a public registry, and checks the new app's effective config (its
  `.npmrc`, `~/.npmrc` and the `registries` of its `pnpm-workspace.yaml`) before it installs, stopping with the line to
  fix. `stackra new` writes the `@stackra-pro` line next to the `@stackra` one in a new workspace root (STA-2900).
- dc9f93f: The session-setting check of `stackra validate --repository` no longer enters `.cache` folders: they hold generated
  output, and reading gen's golden cache while gen's tests rewrote it failed the check at random under parallel runs.
- 515b1f5: `stackra consumer-gate` now runs the `scaffold` consumer instead of refusing it: with `--checkout` at the starter
  templates pin, cores own built CLI makes the app with `stackra create --starter --tarballs` (files only), adds a
  service with `stackra new service --data`, copies the matrix fixture into it and gates the app in pack mode. Matrix
  entries carry a `pinned` date and the summary flags a pin older than 14 days as stale; `--product <name> --pin`
  prints `<repo> <ref>` so a workflow checks out the pinned commit.
- 49900b1: The contract test tier of ADR 0182 (STA-2837). `@stackra/vitest-config/contract` exports `contractTier` and
  `CONTRACT_TESTS`, and the service and library presets leave `CONTRACT_TESTS` out of their unit, react and native
  projects; gen writes `.stackra/vitest.contract.config.ts` for a member with a `.contract.test.ts`, and
  `stackra test --tier contract` runs it (`turbo run test:contract` at the root). `stackra contract [--base <ref>]` runs
  `oasdiff breaking` on every member's OpenAPI projection (a deleted member's every operation is a break) of its `stackra.manifest.json` against the merge base with
  `origin/main`, inlining mounted packages' shapes, and fails on each error-level break that
  `tools/contract/accepted-breaks.yaml` does not excuse. Install the binary with `mise install github:oasdiff/oasdiff@1.40.0`.
- c9478e4: `stackra create` writes the registry it fetched the starter from (`--registry`, `STACKRA_REGISTRY`, else the Stackra
  registry) into the new app's `.npmrc`, and moves every scope line the starter maps to the default registry with it, so
  an app made from a mirror or a local registry installs from that registry too. `@stackra/repo-checks` knows the one
  unscoped member, `create-stackra`, the `npm create stackra` initializer (ADR 0199, amendment of 2026-11-27; STA-2897).
- 781b4c5: `stackra db diff` derives a model's trait columns from its traits, the static form of `traitsOf`. Each column-writing trait (`HasPublicId`, `Timestamps`, `UserStamps`, `SoftDeletes`, `Archivable`, `Versioned`, `HasTree`, `HasMetadata`, `BelongsToTenant`, `BelongsToTenantOrPlatform`, `HasOwner`) gives the columns and indexes its migration macro writes, with the macro's type and nullability, over the field the checker read: a `HasTree` model now agrees with `t.tree()` (`ltree` path, nullable on an existing table, GiST index, `varchar(33)` parent with its index) instead of reporting `column_type tree_path` and `undeclared_index idx_<table>_parent_id`, and a `Partitioned({ by })` model agrees with `t.partitionBy`'s BRIN index. The blanket tolerance of `tree_path` and `metadata` on every table is gone, so those columns on a table whose model lacks the trait are now `undeclared_column`, and a `HasTree` table whose path is not `ltree` or lacks its GiST index is reported. A `version` field is typed `integer` only under `Versioned`. New exports: `TRAIT_COLUMNS`, `traitColumnsOf` and the `TraitColumns` type; `SchemaSnapshot` columns may say `nullable: "either"` and indexes `optional`. Discovery keeps the constant properties of a trait's object argument when another is not constant (`Partitioned({ by, retain: Duration.days(400) })` keeps `by`).
- 8d49cb1: The `stackra dev` pre-flight probes the lane's own ports: the service runtime's gateway port and each member's dev
  port, moved by `STACKRA_LANE` × `environments.dev.lanes.portStep`, the same ports the run then uses (`--port`). Lane 1
  now starts while lane 0 runs. The runtime's dashboard port is no longer probed: one shared daemon serves it and the
  dev run opens no dashboard.
- c53d938: `stackra dev` no longer drops the service runtime's "release with security updates" notice: it prints it as its own
  line (`stackra dev: the service runtime has a security release (…): upgrade Stackra to take it`). The plain release
  notice and its update line are still dropped, since that update would break the version `mise.toml` pins.
- af2bf52: `stackra doctor` and the `stackra dev` pre-flight now see a dev port held by a listener bound only to a loopback
  address (127.0.0.1 or ::1, as Vite's dev server binds). The port check bound only the wildcard address, which macOS
  allows beside such a listener, so the port was reported free; it now also binds 127.0.0.1 and ::1 (skipping an address
  the machine lacks) and calls the port free only when every bind succeeds.
- a2a17b5: `stackra doctor` warns when a Worker member of the root runway (`targets.cloudflare-workers.members`) has no smoke
  check, in the new row `Worker smoke checks` under Repo, because a 0.34.0 Worker deploy refuses such a member before
  anything ships. The row names only the member keys (never a smoke URL or bearer variable), points at change 18 of the
  "Upgrade to 0.34" note in the docs, never fails, and is not one of the quick checks `stackra dev` runs. A runway with
  no Worker members gets no row.
- 023b3ec: `stackra create` and `stackra new service` give each service a tsconfig.json whose `compilerOptions.paths` mirror its
  package.json `imports`, so `stackra dev` can start Encore: Encore 1.58 ignores `imports` (it reads `#modules/x` as a
  package and fails with "failed to get the node_modules path") and reads `paths` only from the service's own tsconfig,
  never through `extends` (STA-2794).
- 83f6a35: `stackra encore:prepare` keeps Encore's own `"~encore/*": ["./encore.gen/*"]` tsconfig path when a service has it, so a
  service in typed Encore mode keeps the path its generated `~encore/auth` import needs (STA-2934).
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
- 92a5053: `stackra gen` at a workspace root whose root runway still carries the removed engine block refuses it once, with
  `runway_engine_block_removed`, before any member runs, instead of once per service.
- 8a465a8: The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
  changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
  and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.
  
  `@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
  `stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
  keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
  defaults (the `figentra` profile and all four regions).
- 66c56c2: `stackra new service` writes a service that `stackra gen` accepts and Encore runs (STA-2794): no empty root module
  (gen writes `#stackra/module`, and the test boots that one), `encore.dev` pinned to the workspace's reference version
  (root package.json `stackra.engine`, else the deprecated `stackra.encore`, else the default catalog, else the CLI's
  own), `@stackra/console` and zod with `--data` (the console entry and schemas gen writes import them), no
  `"sideEffects": false`, and a `.gitignore` with the lines `encore run` would otherwise add, so `git status` stays clean
  after `stackra dev`.
- ba5db6a: `stackra validate --repository` refuses a git submodule nobody declared as public (STA-2918, ADR 0526 decision 4).
  `git clone --recursive` fetches every submodule, so a private one breaks the clone for everyone outside the team. The
  `layout` rule now reads the root `.gitmodules`: each submodule needs its path in package.json
  `stackra.layout.submodules` with the reason anyone can clone it, and an https or relative URL (no ssh, local path or
  user info; a finding masks user info as `***`). A declaration with no submodule behind it is reported as stale.
  `@stackra/repo-checks` exports `checkSubmodules`, `submodulesOf` and the type `Submodule`.
  
  Upgrading: a repository that keeps a public submodule adds
  `"stackra": { "layout": { "submodules": { "<path>": "<why anyone can clone it>" } } }` to its root package.json, or
  removes the submodule.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [8ca387c]
- Updated dependencies [5421db6]
- Updated dependencies [7083074]
- Updated dependencies [7567fba]
- Updated dependencies [aeb5cee]
- Updated dependencies [422f765]
- Updated dependencies [fc459f7]
- Updated dependencies [bea5ceb]
- Updated dependencies [b83a925]
- Updated dependencies [71ef0f0]
- Updated dependencies [5ef9f71]
- Updated dependencies [422f765]
- Updated dependencies [c344c82]
- Updated dependencies [5ef9f71]
- Updated dependencies [5ef9f71]
- Updated dependencies [6c6f275]
- Updated dependencies [ba14c68]
- Updated dependencies [1283d52]
- Updated dependencies [ba14c68]
- Updated dependencies [ad7feef]
- Updated dependencies [49900b1]
- Updated dependencies [c9478e4]
- Updated dependencies [b30777a]
- Updated dependencies [781b4c5]
- Updated dependencies [77c2cd9]
- Updated dependencies [a401fbe]
- Updated dependencies [88a9d1a]
- Updated dependencies [a0f3ad6]
- Updated dependencies [4534fd4]
- Updated dependencies [ebc2e42]
- Updated dependencies [5c17430]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [512397e]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [83f6a35]
- Updated dependencies [83f6a35]
- Updated dependencies [83f6a35]
- Updated dependencies [da0ecbc]
- Updated dependencies [72b14d3]
- Updated dependencies [d366d23]
- Updated dependencies [d34db17]
- Updated dependencies [95dffae]
- Updated dependencies [06887f6]
- Updated dependencies [5b0b24d]
- Updated dependencies [75b7f43]
- Updated dependencies [8388849]
- Updated dependencies [a1e3a6f]
- Updated dependencies [a1e3a6f]
- Updated dependencies [4a9a528]
- Updated dependencies [3c832da]
- Updated dependencies [a1e3a6f]
- Updated dependencies [760afd7]
- Updated dependencies [bea5ceb]
- Updated dependencies [77ab175]
- Updated dependencies [6ce0a8c]
- Updated dependencies [8a465a8]
- Updated dependencies [5141b1e]
- Updated dependencies [a652bc6]
- Updated dependencies [44fe750]
- Updated dependencies [3f8ee6b]
- Updated dependencies [576792e]
- Updated dependencies [f79b3f6]
- Updated dependencies [bb80513]
- Updated dependencies [ba5db6a]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [2f6cbc5]
- Updated dependencies [6680f11]
- Updated dependencies [a47d56a]
- Updated dependencies [aeb5cee]
- Updated dependencies [e04a628]
- Updated dependencies [02157dc]
- Updated dependencies [a47e963]
- Updated dependencies [3513048]
- Updated dependencies [fea91eb]
- Updated dependencies [2f1e2c2]
- Updated dependencies [cc85783]
- Updated dependencies [3b2742a]
- Updated dependencies [aff09a3]
- Updated dependencies [3d99f09]
- Updated dependencies [b052b6b]
- Updated dependencies [b21afe3]
- Updated dependencies [69526c3]
- Updated dependencies [eabcd6e]
- Updated dependencies [b51486a]
- Updated dependencies [19a4f6c]
- Updated dependencies [8ca387c]
- Updated dependencies [6add9b1]
- Updated dependencies [1893cce]
- Updated dependencies [d24706c]
- Updated dependencies [2f1e2c2]
- Updated dependencies [fd33bf4]
- Updated dependencies [e16e1fc]
- Updated dependencies [13ce6ae]
- Updated dependencies [9636a29]
- Updated dependencies [601c9a3]
- Updated dependencies [c4a19e8]
  - @stackra/runway@0.34.0
  - @stackra/gen@0.34.0
  - @stackra/repo-checks@0.34.0
  - @stackra/agents@0.34.0
  - @stackra/app@0.34.0
  - @stackra/config@0.34.0
  - @stackra/console@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/skills@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/mcp@0.34.0
  - @stackra/support@0.34.0

## 0.33.1

### Patch Changes

- e885a38: `stackra dev --surface` and `stackra dev --product` go on when `stackra gen` refuses a member. gen already runs every
  member and writes what it can before it exits 1, so one member's refusal no longer stops every surface: dev names the
  refusal on stderr and serves with what gen wrote. Any other gen failure still stops dev, and a surface whose own
  config gen did not write still stops as before. `stackra build` and `stackra gen --check` keep stopping on a refusal.
- e885a38: A service whose configuration reads a required `@Secret` at boot starts under a local `stackra dev`. New command:
  `stackra dev secrets init [--rotate] [--from <file>]` writes a random dev value for each required secret the
  workspace's running members declare, and for each name a member's runway lists under `environments.dev.secrets`
  (optional in the configuration or not), to `.stackra/dev-secrets.json` (gitignored, mode 600). It prints names, never a
  value, and lists the names a random value would break (a connection string, the events relay's key pair) as needing
  a value. An existing file only gains its missing names unless `--rotate`; `--from` copies a name shared with another
  repository. `stackra dev` adds the file's values for a member's own declared names to its tool run. The testbed upload
  excludes the file (ADR 0525, amendment of 2026-11-10).
- d60f9d5: A service's Encore app resolves its `#` imports, and its typecheck no longer resolves a compiled workspace package's
  `#` imports into the service. Encore honours only the first `./` target of a tsconfig `paths` key, so
  `stackra encore:prepare` writes, and `stackra validate --repository` expects, each package.json `imports` key with its
  first target only (`pathsOfImports`). And because tsc applies `paths` to every package a service compiles, gen writes
  the service's `.stackra/tsconfig.typecheck.json` (its tsconfig without `paths`), and `stackra typecheck` runs on it in a
  service. After upgrading, run `stackra encore:prepare` in each service and regenerate (ADR 0091, rule 4 as corrected
  2026-11-10).
- e885a38: A service's generated Encore services move out of the `.stackra` dot folder, so Encore finds them: it skips dot
  folders when it discovers services, and an Encore build of `.stackra/encore/<svc>/` had no services at all.
  
  - `stackra gen` writes them into `stackra-encore/<svc>/` at the member root, beside `encore.app`; `@stackra/gen`
    exports the folder name as `ENCORE_SERVICES_DIR`. The runtime entry and gen output stay in `.stackra/`, and the
    generated files import them from there.
  - `stackra dev` runs `encore run` in the member root.
  - Runway's Encore Cloud deploy tree carries `stackra-encore/` and reads `encore.app` from the member root.
  
  Add `stackra-encore/` to your repository's `.gitignore`, then regenerate (`stackra gen`). The old
  `.stackra/encore/` can be deleted; Encore never discovers it.
- Updated dependencies [d60f9d5]
- Updated dependencies [e885a38]
- Updated dependencies [e885a38]
- Updated dependencies [e885a38]
- Updated dependencies [e885a38]
- Updated dependencies [e885a38]
- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
  - @stackra/repo-checks@0.33.1
  - @stackra/gen@0.33.1
  - @stackra/runway@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/mcp@0.33.1
  - @stackra/console@0.33.1
  - @stackra/skills@0.33.1
  - @stackra/config@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Minor Changes

- 41a5ff0: `stackra test --tier e2e` runs in a package too: it uses the `.stackra/playwright.e2e.config.ts` gen writes for a package that has a `.e2e.page.tsx`, and refuses with a hint when there is none. A service or a worker still refuses.

### Patch Changes

- 0ed69c1: The duplicate-export check now exempts five names that two packages each declare for a different concept: `FooterLink`, `RawBody`, `Surface`, `SurfaceKind` and `settingsKeyOf`. Each entry gives its reason. `validate` on main no longer reports them.
- 89253a8: `stackra duplicate-exports` allows five names that today's kit blocks share with older exports, each with its reason:
  
  - `CalendarSystem`: ui derives its picker list from i18n's enum.
  - `LocaleSwitcher` and `LocaleSwitcherProps`: ui's drawn switcher, and i18n's headless kit block that binds it.
  - `PushPermission` and `PushRegistration`: notifications' registration port and its answer, and platform's push address and permission hook.
  
  Main's `validate --repository` reported them.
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
- 03da426: `runAsTenant` (`@stackra/tenancy/testing`) now sets `app.tenant_id` transaction-locally in every transaction that starts inside it on a connected database (a factory's flush, a `database.transaction`), so a test's setup rows pass the tenant policy under a role without `BYPASSRLS`, instead of being refused by row-level security. It still opens no transaction itself, sets no scope setting and proves nothing about isolation (`asTenant` does). The session-setting check allows this one testing path.
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [6186329]
- Updated dependencies [6186329]
- Updated dependencies [93d63bb]
- Updated dependencies [0a57fb3]
- Updated dependencies [3c47a3a]
- Updated dependencies [2e3e323]
- Updated dependencies [93d63bb]
- Updated dependencies [54aa1e7]
- Updated dependencies [4bf092e]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [41a5ff0]
- Updated dependencies [0a57fb3]
- Updated dependencies [93d63bb]
- Updated dependencies [7d0e16f]
- Updated dependencies [6186329]
- Updated dependencies [52d2593]
- Updated dependencies [0f7448f]
- Updated dependencies [89253a8]
- Updated dependencies [c7144a0]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/repo-checks@0.33.0
  - @stackra/gen@0.33.0
  - @stackra/runway@0.33.0
  - @stackra/console@0.33.0
  - @stackra/mcp@0.33.0
  - @stackra/skills@0.33.0
  - @stackra/validation@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
- Updated dependencies [597e3e8]
- Updated dependencies [ba6eed7]
  - @stackra/config@0.32.0
  - @stackra/gen@0.32.0
  - @stackra/repo-checks@0.32.0
  - @stackra/runway@0.32.0
  - @stackra/mcp@0.32.0
  - @stackra/console@0.32.0
  - @stackra/skills@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/support@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [73ea174]
- Updated dependencies [5585893]
- Updated dependencies [2ba26cd]
- Updated dependencies [ebfd942]
- Updated dependencies [670f75c]
- Updated dependencies [137a7f9]
  - @stackra/gen@0.31.0
  - @stackra/runway@0.31.0
  - @stackra/repo-checks@0.31.0
  - @stackra/mcp@0.31.0
  - @stackra/console@0.31.0
  - @stackra/skills@0.31.0
  - @stackra/config@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/support@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 5b064da: New `stackra encore:prepare`: in a service, pins `encore.dev` to the default catalog's version and writes tsconfig `baseUrl` and `paths` from package.json `imports`, the two things Encore needs to build the app at the member root. Run `pnpm install` after a pin change.
- 0765ecc: Runway publishes a pull request's preview (STA-1907, ADR 0289 decision 7).
  
  - `publishProduct({ environment: "preview", pullRequest: n })` uploads the console bundle and writes
    `host:<product>-pr-<n>.figentra.cloud` and `release:<product>:console:pr-<n>`, both expiring after 7 days, with no canary; the
    answer carries `host`. A host row another product holds is refused before any upload. `pullRequestPreviewHost(product, n)` and `PULL_REQUEST_PREVIEW_SETTINGS` are exported.
  - `EdgeKvWriter.put(key, value, ttlSeconds?)` takes an optional expiry; `WranglerEdgeKvDriver` passes it as `--ttl`.
  - `EdgeKvWriter.read(key)` answers the row or `null`; every driver implements it (wrangler's `kv key get --text`,
    where the API's 404 is `null`).
  - The product command takes `--pr <n>` (or `STACKRA_PULL_REQUEST`) with `--env preview` (digits only), and prints the host.

### Patch Changes

- be079e7: `stackra testbed run` gives every health and slot probe a 60 s deadline, as `testbed` does since figentra/testbed#22.
  One box that keeps its SSH session open without answering (still booting, or a wedged Session Manager session) no
  longer stalls a waiting run forever: that box counts as unhealthy for one look, and the next look tries it again.
- c8e7592: `StoredSetting` and `StoredSettingRevision` are owned: both take `BelongsToTenantOrPlatform`, so a row's `tenant_id` is the running `withTenant` call's tenant, or NULL in a platform call. `@stackra/settings` now depends on `@stackra/tenancy`. The `settings:diff` and `settings:apply` runner writes through `TenantIsolationService.withTenant` as a system actor inside its `withScope` transaction, at a tenant node as that tenant and at the root or a product node as the platform, and no longer sets `app.tenant_id` itself. `@stackra/cli` drops the runner from `SESSION_SETTING_ALLOWED`.
- 11def65: The settings tables are tenant-owned in the platform form (migration `settings.0004_contract_settings_tenancy`):
  `stored_settings` and `stored_setting_revisions` get a nullable `tenant_id`, filled from `app.tenant_id` by default (a
  NULL row is the platform's), forced row-level security and the platform policies. The migration backfills a row at a
  tenant node (`nlevel(scope_path) = 3`) from its scope and keeps a row at the root or a product node as a platform row.
  A user's row is now keyed `(tenant_id, group_key, user_id)` (NULLs not distinct), and every user lookup names the
  session's own owner. New system function `settings.claim_due_revisions` (no runtime caller yet).
  
  The `settings:diff` and `settings:apply` runner (`openSettingsSession`) now sets `app.tenant_id` by the same rule: a
  tenant node is its own owner, the root and a product node are the platform's, and a node below a tenant node is refused
  (the runner cannot read its tenant without the scope tree yet). `@stackra/cli`'s session-settings check allows that one
  write.
  
  Upgrade: the migration refuses, changing nothing, while a setting or revision sits below a tenant node or belongs to a
  user (a user row names no scope, so its tenant cannot be read, and as a platform row every tenant could read it).
  Record those values, delete the rows (`nlevel(scope_path) > 3`, or `user_id is not null`) from both tables, migrate,
  then write the values again from a session in each node's or user's tenant.
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [04d04e4]
- Updated dependencies [0bf0a7f]
- Updated dependencies [7d60f82]
- Updated dependencies [418e195]
- Updated dependencies [e1e95d1]
- Updated dependencies [5b064da]
- Updated dependencies [dab9009]
- Updated dependencies [e1e1b5e]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
- Updated dependencies [5b064da]
- Updated dependencies [a3a3190]
- Updated dependencies [0765ecc]
- Updated dependencies [f4df473]
- Updated dependencies [cd2496b]
- Updated dependencies [d5a7d0a]
- Updated dependencies [15dba8d]
  - @stackra/gen@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/repo-checks@0.30.0
  - @stackra/runway@0.30.0
  - @stackra/console@0.30.0
  - @stackra/mcp@0.30.0
  - @stackra/skills@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Minor Changes

- 6f43cd8: `stackra constitution` writes `.flow/constitution.md` (the file Figentra Flow's `flow-*` commands read) from the docs
  laws, and `stackra validate --repository` reports it missing or out of date (`constitution`). It was rendered by core's
  agents-sync script, which retires now that Flow projects `.agents/` (STA-2098 H6).
  
  The stackra preset's workspace-layout rule and guard hint name the docs site as Fumadocs on a Worker (ADR 0514), not
  Mintlify.

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [f069f95]
- Updated dependencies [edc2781]
- Updated dependencies [b26036e]
- Updated dependencies [8ad5f87]
- Updated dependencies [75ec6eb]
- Updated dependencies [856207e]
- Updated dependencies [1b727b9]
- Updated dependencies [45afd22]
- Updated dependencies [25b99da]
- Updated dependencies [6f43cd8]
  - @stackra/gen@0.29.0
  - @stackra/repo-checks@0.29.0
  - @stackra/runway@0.29.0
  - @stackra/console@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/mcp@0.29.0
  - @stackra/skills@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [f0be8d8]
- Updated dependencies [7a87018]
  - @stackra/gen@0.28.0
  - @stackra/runway@0.28.0
  - @stackra/mcp@0.28.0
  - @stackra/console@0.28.0
  - @stackra/repo-checks@0.28.0
  - @stackra/skills@0.28.0
  - @stackra/config@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/support@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [fb1ae38]
  - @stackra/gen@0.27.0
  - @stackra/runway@0.27.0
  - @stackra/mcp@0.27.0
  - @stackra/console@0.27.0
  - @stackra/repo-checks@0.27.0
  - @stackra/skills@0.27.0
  - @stackra/config@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/support@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [e9d32d7]
- Updated dependencies [ec00fd8]
- Updated dependencies [081989b]
- Updated dependencies [b1603a7]
- Updated dependencies [5c0aafc]
- Updated dependencies [9b02a7c]
- Updated dependencies [15b5fd2]
  - @stackra/repo-checks@0.26.0
  - @stackra/gen@0.26.0
  - @stackra/runway@0.26.0
  - @stackra/mcp@0.26.0
  - @stackra/console@0.26.0
  - @stackra/skills@0.26.0
  - @stackra/config@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/support@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Minor Changes

- 8f8ddcf: System workers and pre-tenant routes can now find tenant rows before they know the tenant, through one narrow,
  audited way in (ADR 0239 amendment, gap A).
  
  A migration gives a tenant table `t.systemAccess({ select, update, reason })`. This lets the new
  `stackra_system_access` role read the `select` columns and write the `update` columns, and nothing else. The role
  cannot log in, does not bypass row-level security, and no one is a member of it, so no session can become it. The
  package then writes its lookup or claim with `schema.systemFunction({ name, args, returns, sql, reason })`. The
  function runs as that role with a fixed search path, returns only the columns it declares (ids and the tenant id),
  and only the service may call it. The worker then loads each row in that row's tenant.
  
  `assertRowSecurity`, and so every service's generated isolation test, refuses anything looser: a policy for anyone
  but the role, a member of the role, a role that bypasses row-level security, a grant beyond the declared columns, or
  a function that is not `SECURITY DEFINER`, does not pin its search path, or that anyone may call.
  `stackra row-security-declarations` lists both declarations with their reasons for review.
  
  Deployment: the database user that runs migrations needs `CREATEROLE` the first time a migration uses either
  declaration. A managed Postgres master user (RDS) has it; RUNWAY's deploy role must have it too.

### Patch Changes

- Updated dependencies [689c37b]
- Updated dependencies [8a8fa6f]
- Updated dependencies [e997ead]
  - @stackra/gen@0.25.0
  - @stackra/repo-checks@0.25.0
  - @stackra/runway@0.25.0
  - @stackra/mcp@0.25.0
  - @stackra/console@0.25.0
  - @stackra/skills@0.25.0
  - @stackra/config@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/support@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Minor Changes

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

- Updated dependencies [35959f6]
- Updated dependencies [b4c2501]
- Updated dependencies [2df7162]
  - @stackra/gen@0.24.0
  - @stackra/runway@0.24.0
  - @stackra/mcp@0.24.0
  - @stackra/console@0.24.0
  - @stackra/repo-checks@0.24.0
  - @stackra/skills@0.24.0
  - @stackra/config@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/support@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- c8998d9: A new service scaffolded outside a workspace now names `@electric-sql/pglite` 0.5.15 and `@electric-sql/pglite-pgvector`
  0.0.16, as the catalog does since PostGIS support.
- 4e4b61a: `stackra gen` and `stackra gen --check` at a workspace root now print the warnings of every member, also members
  that pass, and end with a line such as `gen: N warning(s) in M member(s)`. Before, a member's warnings only showed
  when that member failed. Warnings never change the exit code.
- a002570: The session-settings check now allows the shared replay of the `withScope` settings (used by a replica read and a
  `requiresNew` transaction) instead of the Postgres database driver, which no longer writes a setting itself.
- Updated dependencies [7ff4969]
- Updated dependencies [926faa4]
- Updated dependencies [96374f4]
- Updated dependencies [557809c]
- Updated dependencies [c26fb86]
- Updated dependencies [8b42c02]
- Updated dependencies [1083617]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
- Updated dependencies [a42a80c]
- Updated dependencies [f790fa1]
- Updated dependencies [fb6e2b3]
  - @stackra/gen@0.23.0
  - @stackra/repo-checks@0.23.0
  - @stackra/runway@0.23.0
  - @stackra/mcp@0.23.0
  - @stackra/console@0.23.0
  - @stackra/skills@0.23.0
  - @stackra/config@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/support@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [157ddff]
- Updated dependencies [e41d9a1]
- Updated dependencies [4663a61]
- Updated dependencies [3a9a6be]
  - @stackra/repo-checks@0.22.0
  - @stackra/gen@0.22.0
  - @stackra/runway@0.22.0
  - @stackra/mcp@0.22.0
  - @stackra/console@0.22.0
  - @stackra/skills@0.22.0
  - @stackra/config@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/support@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [2974e54]
- Updated dependencies [ae9cb23]
- Updated dependencies [d25a7a0]
- Updated dependencies [9feea9d]
- Updated dependencies [00a2477]
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
- Updated dependencies [4242bbb]
  - @stackra/gen@0.21.0
  - @stackra/runway@0.21.0
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/mcp@0.21.0
  - @stackra/console@0.21.0
  - @stackra/repo-checks@0.21.0
  - @stackra/skills@0.21.0
  - @stackra/config@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [671c9fd]
- Updated dependencies [3b48b0f]
- Updated dependencies [6623da1]
- Updated dependencies [667a3b5]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/runway@0.20.0
  - @stackra/gen@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/mcp@0.20.0
  - @stackra/console@0.20.0
  - @stackra/config@0.20.0
  - @stackra/repo-checks@0.20.0
  - @stackra/skills@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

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

- 4069d77: The docs link check treats an HTML file under `assets/` (a brand email template with placeholder links) as a file the
  site serves, not a page: a link may point at it, and its own links are not checked.
- e105174: The infrastructure and developer packages describe sops and figentra/secrets instead of Infisical (ADR 0525).
  
  - `@stackra/infra-aws-runtime`: the RDS Proxy login secret's description names the vault, not Infisical, so the next
    apply updates that description in place. The docs name the vault and runway's secrets sync.
  - `@stackra/infra-tools`: the tools-stack secrets sync is the vault's (`secretsSync` keeps its shape: `source`,
    `principal`, `externalId`); the missing external id error names the secrets sync.
  - `@stackra/infra-github`, `@stackra/infra-cloudflare`, `@stackra/infra-identity`, `@stackra/infra-observability`,
    `@stackra/runway`, `@stackra/mcp`, `@stackra/cli`, `@stackra/fiscal`, `@stackra/licensing`: docs and comments only.
    `githubPlan` still turns `providers.infisical` into the `INFISICAL_*` CI variables until plan phase P6.
- 5d6448a: `stackra doctor` no longer checks for the Infisical CLI and login (ADR 0525). A workspace whose root scripts run
  `secrets-exec.mjs` is checked for the sops CLI, the Google Application Default Credentials file sops decrypts with
  (its presence only; the credential is never read) and a `figentra/secrets` clone with an `agents` folder. The
  `infisical` doctor need and the `DoctorWorkspace.infisical` field are gone. The testbed's toolchain test no longer
  expects the Infisical CLI in `mise.toml`; the boxes keep their own pin until they read sops.
- afd7846: Gen has warnings: a `GenError` with `severity: "warning"` prints as `<at> warning <code> ...` with its fix, never stops
  gen writing, and comes back in `warnings` from `generateMember` and `generate`; `stackra gen` and `stackra gen --check`
  print it and exit 0, while an error still exits 1. ADR 0101's checks run in the full pass as the new exported
  `checkActionFirst`: `action_without_workflow` warns an action that takes another service's client, a sibling module's
  service or `ConnectionStore` and starts no workflow, and `workflow_without_action` refuses a controller, command or
  listener that takes a workflow or `WorkflowRunner`, or starts a workflow itself. The source reader records the
  workflows a class starts as `DeclaredClass.workflows` (STA-340).
- 41dcbf6: `stackra testbed` defaults to the `figentra` AWS profile, which replaces the old profile name for the same
  account. The key file keeps its live name; `STACKRA_TESTBED_AWS_PROFILE` still overrides the profile.
- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [2933e48]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [e105174]
- Updated dependencies [ee00741]
- Updated dependencies [5830168]
- Updated dependencies [ef04935]
- Updated dependencies [1cc3bd3]
- Updated dependencies [afd7846]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [b800ae4]
- Updated dependencies [3aaf758]
- Updated dependencies [619099f]
- Updated dependencies [dd9427a]
- Updated dependencies [fc845f4]
- Updated dependencies [c239773]
- Updated dependencies [414586e]
- Updated dependencies [7a83de3]
- Updated dependencies [1f33c82]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
  - @stackra/contracts@0.19.0
  - @stackra/gen@0.19.0
  - @stackra/runway@0.19.0
  - @stackra/config@0.19.0
  - @stackra/mcp@0.19.0
  - @stackra/repo-checks@0.19.0
  - @stackra/console@0.19.0
  - @stackra/skills@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [2a7bc6d]
- Updated dependencies [baee3a3]
  - @stackra/gen@0.18.1
  - @stackra/runway@0.18.1
  - @stackra/mcp@0.18.1
  - @stackra/console@0.18.1
  - @stackra/repo-checks@0.18.1
  - @stackra/skills@0.18.1
  - @stackra/config@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/support@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [15cd10c]
- Updated dependencies [79dcafb]
- Updated dependencies [dbf1c33]
  - @stackra/runway@0.18.0
  - @stackra/gen@0.18.0
  - @stackra/mcp@0.18.0
  - @stackra/console@0.18.0
  - @stackra/repo-checks@0.18.0
  - @stackra/skills@0.18.0
  - @stackra/config@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/support@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- ff88313: `stackra deploy` takes `--from-env`: the secret sync it runs before services ship reads the job's environment (a
  decrypted sops scope, ADR 0525) instead of Infisical. And `--member` now always ships the named Worker members
  through the Workers provider: in a repository whose root runway has `surfaces` (core), a Worker deploy no longer runs
  the product publish or asks for `--assets-bucket`, `--assets-origin`, `--kv-namespace` and `--served`.
- 2da4d9d: Fixes from typechecking os on 0.17.1. Runway's eleven commands and `stackra runway` are `bin` commands, so no member
  hosts them (their classes are not exported from `@stackra/runway/node`), and gen hosts console commands only from a
  member's runtime `dependencies`, never its devDependencies. A hosted package's entities carry no `~defaults` marker its
  published types lack, and a package-base override no longer imports a field hatch it does not use.
- Updated dependencies [2da4d9d]
  - @stackra/gen@0.17.2
  - @stackra/runway@0.17.2
  - @stackra/mcp@0.17.2
  - @stackra/console@0.17.2
  - @stackra/repo-checks@0.17.2
  - @stackra/skills@0.17.2
  - @stackra/config@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/support@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/runway@0.17.1
  - @stackra/mcp@0.17.1
  - @stackra/console@0.17.1
  - @stackra/gen@0.17.1
  - @stackra/repo-checks@0.17.1
  - @stackra/skills@0.17.1
  - @stackra/config@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/support@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Minor Changes

- 4c6bf13: `stackra runway <command>` runs every Runway command (ADR 0529 decision 4): the same options, exit codes and `--json`
  output as the `runway` binary, which now prints a deprecation notice and stays only as an alias for one minor release.
  `@stackra/runway/node` exports `RUNWAY_COMMANDS`.

### Patch Changes

- Updated dependencies [a32f323]
- Updated dependencies [4c6bf13]
  - @stackra/repo-checks@0.17.0
  - @stackra/runway@0.17.0
  - @stackra/mcp@0.17.0
  - @stackra/console@0.17.0
  - @stackra/gen@0.17.0
  - @stackra/skills@0.17.0
  - @stackra/config@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/support@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Minor Changes

- 585f9de: `stackra validate --repository` checks the repository layout (ADR 0526): the root holds only its Flow preset's
  template entries, its member folders, `tools/` with a README and the extras package.json `stackra.layout.allow`
  declares with a reason; never a root `src/` or a `scripts/` or `bin/` folder, and no path named `figentra-flow`.

### Patch Changes

- e43a1a7: `stackra create` no longer copies the template's `.infisical.yaml` into a new app, so the app never binds
  Figentra's Infisical project; it sets up its own secrets.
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
- Updated dependencies [89d4633]
- Updated dependencies [6ed8ab1]
- Updated dependencies [585f9de]
- Updated dependencies [31378e6]
- Updated dependencies [33c88a5]
- Updated dependencies [08be546]
- Updated dependencies [c6e4715]
- Updated dependencies [64cfc1d]
- Updated dependencies [5bf8ad3]
  - @stackra/runway@0.16.0
  - @stackra/gen@0.16.0
  - @stackra/repo-checks@0.16.0
  - @stackra/validation@0.16.0
  - @stackra/mcp@0.16.0
  - @stackra/console@0.16.0
  - @stackra/config@0.16.0
  - @stackra/skills@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- @stackra/runway@0.15.0
  - @stackra/mcp@0.15.0
  - @stackra/console@0.15.0
  - @stackra/gen@0.15.0
  - @stackra/repo-checks@0.15.0
  - @stackra/skills@0.15.0
  - @stackra/config@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/support@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- cc8dbb1: `stackra duplication` no longer counts committed generated files (`**/*.gen.ts`, such as `src/node/entities.gen.ts`)
  in a member's source run.
- Updated dependencies [fda1d53]
  - @stackra/runway@0.14.4
  - @stackra/mcp@0.14.4
  - @stackra/console@0.14.4
  - @stackra/gen@0.14.4
  - @stackra/repo-checks@0.14.4
  - @stackra/skills@0.14.4
  - @stackra/config@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/support@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- Updated dependencies [3ccf74a]
- Updated dependencies [64e4840]
  - @stackra/runway@0.14.3
  - @stackra/mcp@0.14.3
  - @stackra/console@0.14.3
  - @stackra/gen@0.14.3
  - @stackra/repo-checks@0.14.3
  - @stackra/skills@0.14.3
  - @stackra/config@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/support@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- @stackra/console@0.14.2
  - @stackra/gen@0.14.2
  - @stackra/runway@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/mcp@0.14.2
  - @stackra/repo-checks@0.14.2
  - @stackra/skills@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- 470d710: `stackra testbed` is deprecated in favour of `testbed` from `@figentra/testbed` (ADR 0522): it keeps working for
  one release, then goes (ADR 0522 step 8). Install `@figentra/testbed` and call `testbed`; the verbs, flags, exit codes
  and `--json` lines are the same.
  The preset's ci-steward and flow-gate command name `testbed run`.
- Updated dependencies [857a7fb]
  - @stackra/runway@0.14.1
  - @stackra/mcp@0.14.1
  - @stackra/console@0.14.1
  - @stackra/gen@0.14.1
  - @stackra/repo-checks@0.14.1
  - @stackra/skills@0.14.1
  - @stackra/config@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/support@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [54e05c6]
  - @stackra/runway@0.14.0
  - @stackra/mcp@0.14.0
  - @stackra/console@0.14.0
  - @stackra/gen@0.14.0
  - @stackra/repo-checks@0.14.0
  - @stackra/skills@0.14.0
  - @stackra/config@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/support@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [dc4b3f0]
- Updated dependencies [5d10209]
- Updated dependencies [6e61084]
  - @stackra/runway@0.13.0
  - @stackra/mcp@0.13.0
  - @stackra/console@0.13.0
  - @stackra/gen@0.13.0
  - @stackra/repo-checks@0.13.0
  - @stackra/skills@0.13.0
  - @stackra/config@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/support@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [e36505c]
  - @stackra/runway@0.12.0
  - @stackra/mcp@0.12.0
  - @stackra/console@0.12.0
  - @stackra/gen@0.12.0
  - @stackra/repo-checks@0.12.0
  - @stackra/skills@0.12.0
  - @stackra/config@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/support@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- 6212377: `stackra testbed` enables us-east-1, last (eu-west-1, eu-west-2, eu-central-1, us-east-1): box 1, whose on-demand
  quota it shared, is terminated (2026-11-06). As figentra/testbed#12.
- @stackra/console@0.11.1
  - @stackra/gen@0.11.1
  - @stackra/mcp@0.11.1
  - @stackra/repo-checks@0.11.1
  - @stackra/runway@0.11.1
  - @stackra/skills@0.11.1
  - @stackra/config@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/support@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [46951df]
  - @stackra/runway@0.11.0
  - @stackra/repo-checks@0.11.0
  - @stackra/mcp@0.11.0
  - @stackra/console@0.11.0
  - @stackra/gen@0.11.0
  - @stackra/skills@0.11.0
  - @stackra/config@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/support@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Minor Changes

- 242ebe4: Approvals and "CI only" are proved, never asserted (STA-2099 item 4). `proveGithubJob` asks the GitHub
  Actions runner for an OIDC token (audience `stackra-runway`), checks GitHub's RS256 signature, the issuer,
  the expiry and the repository, and, for an approval, that the job runs in that runway environment or in a
  GitHub environment `providers.github.environments` declares with reviewers. The deploy, promote and
  product deploy commands prove an environment's `deploy.approval` with it; `--approved` is still parsed
  and proves nothing. Reading runtime secrets from Infisical and `stackra mobile onboard --check|--live`
  need the proof instead of `GITHUB_ACTIONS=true`. A job needs `permissions: id-token: write`.

### Patch Changes

- 4b92f14: `stackra gen` at a workspace root skips a member that a filtered install left out (no `node_modules`), by
  name, instead of refusing every class it cannot resolve. The Quality Gate installs without the playground,
  so `//#gen:workspace` died on 297 `kind_unregistered_base` refusals there.
- a15cacf: A `ref:` Cloudflare account id in `runway.yaml` (`providers.cloudflare.accountId: ref:cloudflare.accountId`) no longer
  reaches wrangler as the account. The deploy job resolves a `ref:`, so the product publish and the edge KV writer now
  leave the job's `CLOUDFLARE_ACCOUNT_ID` in place, and refuse before any upload or KV write when the job has none
  (`RunwayUnresolvedError` names the variable). A literal id is set as before. Runway exports the decision as
  `cloudflareAccountEnv` (STA-2124).
- c4348cd: Runway's child-process helper is `runProgram` (was `runCommand`, file `run-program.function.ts`): a Command is a
  CLI command only (ADR 0294 d23), and `@stackra/console` exports `runCommand` (one symbol, one owner, d15). Behaviour
  unchanged. The duplicate-exports allowance for `runCommand` is gone.
- ff36aea: `stackra testbed run` runs the job detached on the box and follows its log, so a dropped SSH-over-SSM connection no
  longer kills a long job: it reattaches up to three times and takes the exit code from the box. Ctrl-C stops the job on
  the box. SSH keepalives notice a dead session in two minutes. `--postgres` asks the box for a throwaway Postgres. The default regions are eu-west-1, eu-west-2 and
  eu-central-1; us-east-1 joins once box 1 stops.
- f5fa82c: `stackra testbed run` no longer uploads a worktree's `.cache` (its pnpm store, about 7.5 GB); the box agent's seed
  refresh leaves it out too.
- 1c7ab2d: `stackra testbed run` exits 75 at once, with AWS's reason, when no enabled region answers (a bad or expired AWS
  profile), instead of waiting until the caller's own timeout; the GitHub fallback still goes first. As figentra/testbed#14.
- b503e30: `stackra testbed` finds the aws CLI's Session Manager plugin itself: on `PATH`, else the mise-installed copy
  (`mise which`, then mise's install folder), whose folder it puts first on `PATH` for the `aws` and `ssh` it starts.
  Without the plugin, `run` exits 75 at once and says why instead of waiting on "no healthy testbed box" while the boxes
  are healthy (what every run outside a mise-activated shell did from 2026-11-04), and `status` names the reason a box
  did not answer.
- Updated dependencies [a15cacf]
- Updated dependencies [4c0eead]
- Updated dependencies [4749967]
- Updated dependencies [f511762]
- Updated dependencies [e57b9a1]
- Updated dependencies [05da3d4]
- Updated dependencies [242ebe4]
- Updated dependencies [ea40871]
- Updated dependencies [0d65e3f]
- Updated dependencies [242ebe4]
- Updated dependencies [242ebe4]
- Updated dependencies [0d65e3f]
- Updated dependencies [c4348cd]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
  - @stackra/runway@0.10.0
  - @stackra/gen@0.10.0
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/repo-checks@0.10.0
  - @stackra/mcp@0.10.0
  - @stackra/console@0.10.0
  - @stackra/skills@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Minor Changes

- b32691d: `stackra db migrate`, `db rollback`, `settings:diff`, `settings:apply`, `search:reindex`, `search:status`,
  `audit:verify` and `ops bootstrap-operator` are native console commands. Their flags, arguments, safety checks and exit
  codes are unchanged (a usage error exits 2, a refused rollback, a broken audit chain or a failed bootstrap exits 1), and
  each now takes `--json`: migrate and rollback return the environment and the migration names, the settings commands
  the node, environment and rows or revisions, the search commands the job or the indexes, `audit:verify` its report and
  `ops bootstrap-operator` the action's answer. The human output is the console's: success and info lines, lists, a
  settings-diff and search-status table, an audit checklist that only warns when the bundle's own keys were used, and a
  boxed problem for a refusal. `db seed` and `seed-pack` stay passthrough for now, so the seeders' output still streams
  as it runs.
- b0d6fcc: `stackra deploy --env <env>` syncs the services' secrets from Infisical into Encore before it ships, when the root
  runway says `secrets.sync: on-deploy` and the deploy includes services (STA-606). The sync runs inside the deploy lock,
  before the product publish and `deploy()`, so a missing secret ships nothing; `--dry-run` prints the sync's names and
  writers with the plan.
- 044e882: The repository checks `stackra any-ratchet`, `app-native-deps`, `cycles`, `duplicate-exports`, `doc-standard`,
  `catalogue-completeness`, `skill-licences`, `agents check`, `duplication` and `architecture-map --check` now run on
  `@stackra/console`: each finding is a failed checklist row (on standard output, with an "N errors" summary), a clean run
  prints one success line, `--json` writes `{ ok, data }` whose data is the findings array, and any finding still exits 1.
  The notes about lowered `any` baselines and stale duplicate-export allow-list entries are warnings on standard error.
  `stackra duplication --update` and `stackra architecture-map` say what they wrote, and `architecture-map` shows archify's
  output only when it fails, exiting with archify's code. `stackra structure` still prints the page unchanged (`{ page }`
  under `--json`) and `--write-docs` writes it. Every flag, positional and exit code is unchanged.
- 8345ace: `stackra gen` at a workspace root now writes Claude Code's `.claude/launch.json` and VS Code's `dev: <name>` tasks
  from the runways: one server per web surface of the root runway (built, then `stackra preview serve`) and one per app
  or Worker member with a dev port, each building first so it starts on a clean checkout. `stackra validate --repository`
  refuses a hand-edited or stale file and two servers on one port; `stackra gen --check` fails on a stale one.
- 630dc3f: `stackra ls`, `add`, `publish`, `agents sync`, `mcp sync`, `smoke`, `mobile onboard` and `consumer-gate` run as console command classes: the same flags, arguments and exit codes, with themed output and `--json` data (`ls` and `smoke` rows, the `add` item, the `consumer-gate` summary or setup error, the `mobile onboard` steps). `add` and `publish` run pnpm as a task instead of streaming it: its output shows under `--verbose`, its last 20 lines show under the task when it fails, and `publish` prints it when it ends. A failed pnpm run now exits 1 rather than with pnpm's own code.
- c0ff861: `stackra` now runs on `@stackra/console`. Help, `help <command>`, unknown commands (exit 2, with the closest names),
  errors and the version render through the console, so `-v` is `--verbose` and the version is `-V` or `--version`.
  `stackra doctor` is a grouped checklist (Machine, Tools, Repo, Registries, Accounts) whose `--json` output is the rows
  unchanged, `run` included, and a failed row exits 1. `stackra create` shows each step as a task (a failed step shows the
  tail of its output) and gen's summary as a tree. The local MCP serves `doctor` from its command definition. The
  other commands keep their flags and output unchanged and run as passthrough commands until they are converted.
- e9e8e89: Add `stackra promote --to <environment> [--from <environment>] [--sha <sha>] [--dry-run] [--approved]`, which ships what one environment runs to the next through runway's `promote()`, with the same approval check and deploy lock as `stackra deploy --env`.
- 2aeaec8: `writeDevFacts(root, lane)` in `@stackra/runway/node` writes `.stackra/dev/ports.json`, the file `readDevFacts` reads: each member runway's dev url, port, host, https, TLS files and Electron dev ports with the lane offset applied. `stackra dev` calls it before the member tool starts (lane from `STACKRA_LANE`, default 0). The app runway's `environments.<env>.desktop.devtools` is now read, so it leaves `RUNWAY_UNREAD_FIELDS` and its "Not read yet" schema note.
- 3db6529: The docs-site target can now write a Fumadocs site. `emitDocsSite(input, "fumadocs")` prerenders the site to static files with Vite and React Router. It writes the pages under `content/`, the navigation as a page tree in `app/site.json`, the site shell, `llms.txt`, `llms-full.txt` and `_redirects` under `public/`, and a transitional map for the Mintlify component names. It refuses a redirect from a page's own path (`docs_redirect_shadows_page`), a redirect to nowhere (`docs_redirect_target_missing`) and an unmapped, unimported component (`docs_component_unknown`). `DocsConfig` gains `redirects`. Mintlify stays the default until a docs app switches (STA-2026). For a docs member whose generated site is Fumadocs, `stackra dev` and `build` run React Router, and they name `pnpm install` when the site's dependencies are missing. `stackra lint` builds the site, then checks every internal link, image and anchor in it, and exits 1 naming each broken link by page.
- 5030040: The runway host map now generates the edge Worker's routes (`surfaceHosts`, `edgeRoutes`): one `<host>/*` per surface host under a runway zone, beside the stack's own patterns. A bare `*/*` route is refused unless the zone lists `exclusions`, which become script-less routes. The CLI's runway ship probes every host of the map after a product publish and fails when one does not serve TLS.
- b0d6fcc: The Cloudflare Workers provider reads each Worker's secrets from Infisical (`readMemberSecrets`) when it is given the
  runways, and sends them to `wrangler secret bulk` on stdin, after every value is read and before anything ships (STA-606).
  `stackra deploy` gives it the runways when the root runway says `secrets.sync: on-deploy`; without them the provider
  still reads the deploy job's environment.

### Patch Changes

- df5412b: `stackra duplicate-exports` (part of `stackra validate`) allows three intended copies, each with its reason:
  `ApprovalBinding` (the actions contract type and the tenancy model that stores it), `StepUpRequiredError` (the
  actions testing stand-in for identity's refusal) and `DatabaseRunner` (the shape the CLI loads at run time and the
  database package's runner) (STA-2079).
- cbbe4e3: Add the `docs` registry kind (STA-1920, ADR 0514 decision 10). `StackraKind.Docs` is a product's content-only docs
  package, `@figentra/<product>-docs`: MDX pages and their Fumadocs `meta.json` in `content/`, plus assets, with no code.
  `STACKRA_MANIFEST_SCHEMA` accepts `{ "kind": "docs" }` with nothing more. `pnpm validate` places a docs package at the
  repository's `docs/`, asks for no tier, turbo.jsonc or tsconfig, requires `content/`, and treats it as UNLICENSED like
  an app. `stackra add` never installs one: the docs hub depends on it.
- Updated dependencies [b210fc8]
- Updated dependencies [be4a198]
- Updated dependencies [9bb5d55]
- Updated dependencies [2aeaec8]
- Updated dependencies [3db6529]
- Updated dependencies [5030040]
- Updated dependencies [e80a99b]
- Updated dependencies [93bb1e7]
- Updated dependencies [c19ca9c]
- Updated dependencies [da0af20]
- Updated dependencies [b0d6fcc]
- Updated dependencies [2e43c48]
- Updated dependencies [2e43c48]
- Updated dependencies [ca1614e]
- Updated dependencies [c00ae11]
- Updated dependencies [502cba1]
- Updated dependencies [94354cc]
- Updated dependencies [dbe1e9d]
- Updated dependencies [b174a17]
- Updated dependencies [cbbe4e3]
- Updated dependencies [2ae4f65]
- Updated dependencies [f9c825d]
- Updated dependencies [75e94ff]
- Updated dependencies [bd3f314]
  - @stackra/gen@0.9.0
  - @stackra/console@0.9.0
  - @stackra/runway@0.9.0
  - @stackra/repo-checks@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/skills@0.9.0
  - @stackra/mcp@0.9.0
  - @stackra/config@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- 02c47c3: The product publish runs wrangler with `CLOUDFLARE_ACCOUNT_ID` from `providers.cloudflare.accountId` (uploads and KV
  rows), and `stackra deploy --product` passes `appLinks` from `STACKRA_APPLE_TEAMS` (`team=ID,...`) and
  `STACKRA_ANDROID_CERTIFICATES` (`app=AA:BB|CC:DD,...`). `CommandRunner` options take an `env`.
- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
- Updated dependencies [02c47c3]
- Updated dependencies [67e7e8f]
  - @stackra/gen@0.8.0
  - @stackra/runway@0.8.0
  - @stackra/repo-checks@0.8.0
  - @stackra/console@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/mcp@0.8.0
  - @stackra/skills@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- Updated dependencies [448c52f]
  - @stackra/gen@0.7.1
  - @stackra/runway@0.7.1
  - @stackra/mcp@0.7.1
  - @stackra/console@0.7.1
  - @stackra/repo-checks@0.7.1
  - @stackra/skills@0.7.1
  - @stackra/config@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/support@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Minor Changes

- 6afc362: `stackra testbed` works across an ordered list of enabled regions (`--regions a,b`, `STACKRA_TESTBED_REGIONS`, default `eu-west-1`; `--region r` narrows to one). `run` takes a free slot in the first region that has one, else raises the group in the first region with room, else waits (or exits 73 with `--no-wait`, 75 when no box is healthy), and every box is reached through its own region. `run --json` streams the job to stderr and prints one result line on stdout; `status` and `status --json` list every enabled region with its free, total and startable heavy and light slots and mark an unreachable one; `scale` and `unlock` take `--region`, defaulting to the region of the box they name.

### Patch Changes

- @stackra/runway@0.7.0
  - @stackra/mcp@0.7.0
  - @stackra/console@0.7.0
  - @stackra/gen@0.7.0
  - @stackra/repo-checks@0.7.0
  - @stackra/skills@0.7.0
  - @stackra/config@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/support@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- dd1304c: `stackra testbed run` uploads `.agents` with the project, since `pnpm validate` reads its specs, hooks, rules and
  skills; `.git` is left out (the box makes its own snapshot), as `ci-box` did.
- @stackra/console@0.6.1
  - @stackra/gen@0.6.1
  - @stackra/mcp@0.6.1
  - @stackra/repo-checks@0.6.1
  - @stackra/runway@0.6.1
  - @stackra/skills@0.6.1
  - @stackra/config@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/support@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Minor Changes

- 941ae6b: `stackra doctor` checks the machine for what the workspace needs: mise tools, a running Docker engine, the network
  (each address of each host on port 443, flagging edges that drop while sibling addresses answer, with a Cloudflare
  WARP hint), the `@stackra` registry (and `@figentra` when used), GitHub, Encore, Pulumi, disk, free dev ports, and
  Xcode with a simulator only for a mobile member. `--fix` offers each fix and runs it after a yes. `stackra dev` runs
  the quick checks first and stops early with the fix when the machine is not ready.
- e15d9c3: Gen records every panel resource in the manifest's `ui.resources`, under `<module>.<model>`: the tree its builder
  members return, with its owning `module`, its `class` and, in a package, the `from` a host imports it from. Action
  and query classes in the tree are written as their locked keys, and a service or app also lists its hosted packages'
  resources. `generate` takes a `loader` to run the resource classes; `stackra gen` passes one on Vite's module runner,
  and a run without one refuses a member that declares a resource (`resource_loader_missing`). New refusals:
  `resource_unloadable`, `builder_impure`, `resource_operation_unknown` and `resource_duplicate` (STA-1947). The loyalty
  kit's manifest now records its `LoyaltyAccountResource`.
- 67dac91: `stackra deploy --env <environment>` now refuses an environment whose root `runway.yaml` declares
  `deploy.approval` unless `--approved` is passed (as `stackra deploy --product` already does), so it ships only from
  the CI job behind the owner's approval (ADR 0468). A dry run still plans without it. It also runs Runway's `deploy()`
  inside `withDeployLock`, so two deploys of one environment never overlap on one host; the new `fileDeployLock(directory)`
  in `@stackra/runway/node` is that lock (a lease file renewed while the work runs; an ended lease is taken over). Across
  CI runners the caller workflow's `concurrency` group stays the lock (STA-1969).
- 48c074c: `stackra deploy --env <environment>` is now the one command for a product repository: when the root `runway.yaml`
  declares `surfaces` or `mobile`, its `web` and `mobile` kinds run the product publish (the edge KV rows, the R2
  uploads and the EAS submits that `stackra deploy --product` runs), scoped by `--kind`, and every other kind
  (services, desktop, docs) goes through Runway's `deploy()`, under the same approval check and deploy lock. The product
  publish flags (`--assets-bucket`, `--served`, `--region` and the rest) pass through. A failed product publish stops
  the run before the other kinds. `stackra deploy --product` stays as the alias products' CI already calls (STA-1972).
- 4fcb66d: `stackra create <directory>` makes a new Stackra app in an empty folder: the banner, then the name, npm scope, edition
  and package manager (each also a flag; `--yes` takes the defaults), the `@stackra/starter` profile from the Stackra
  registry (or `--starter <dir|tgz>`), the doctor's checks for what the profile needs, then install, `stackra gen` shown
  as a tree of what it wrote, type-check, tests and the first commit. `@stackra/console/node` exports `tarballSpecs`.
- 2993840: `stackra testbed` reaches the boxes by SSH through SSM Session Manager: `ssh` and `rsync` connect to
  `ubuntu@<instance-id>` with an `AWS-StartSSHSession` `ProxyCommand`, so the security group needs no inbound rule and
  a changing public IP (Cloudflare WARP) no longer breaks access. `--ssh-direct` (or `STACKRA_TESTBED_SSH_DIRECT=1`)
  keeps the public-IP path with the port-22 allowlist swap. `awsTestbed`'s `allowedCidrs` is optional: absent or empty
  means no ingress. The Session Manager plugin is pinned in `mise.toml`.

### Patch Changes

- e047d03: `stackra testbed run` starts a box when the slot's group is at 0 and no box is healthy (desired 0 → 1), instead of
  waiting for a box that never comes; with `--no-wait` it still exits 75 after raising it, so the next run finds the box.
- 1677615: `stackra validate` findings in `@stackra/console` (STA-1966):
  
  - `CommandClass` takes `never[]` collaborators, so the `no-explicit-any` disable is gone.
  - `AGENTS.md` gains its PII section.
  - The `create` template's NodeNext imports keep their `.ts` extension without tripping ADR 0233's rule.
  - knip sees the `stackra-console` bin entry (STA-1985).
  - `@stackra/cli`'s duplicate-export check allows console's `Spinner`, `STACKRA_THEME`, `findCommand`, `runCommand` and
    `shapeArabic`, each with its reason.
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [2256bf6]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [f0478cd]
- Updated dependencies [0090b9c]
- Updated dependencies [b98f7ea]
- Updated dependencies [71bbf08]
- Updated dependencies [99750d4]
- Updated dependencies [e15d9c3]
- Updated dependencies [e250d4f]
- Updated dependencies [67dac91]
- Updated dependencies [0183006]
- Updated dependencies [a736fb5]
- Updated dependencies [b74c373]
- Updated dependencies [2ed03e2]
- Updated dependencies [4fcb66d]
  - @stackra/console@0.6.0
  - @stackra/mcp@0.6.0
  - @stackra/gen@0.6.0
  - @stackra/repo-checks@0.6.0
  - @stackra/runway@0.6.0
  - @stackra/skills@0.6.0
  - @stackra/config@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/support@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/runway@0.5.1
  - @stackra/mcp@0.5.1
  - @stackra/gen@0.5.1
  - @stackra/repo-checks@0.5.1
  - @stackra/skills@0.5.1
  - @stackra/config@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/support@0.5.1

## 0.5.0

### Minor Changes

- f7321ea: `stackra deploy --env <environment> [--kind <k,…>] [--member <key,…>] [--sha <sha>] [--dry-run]`, without
  `--product`, ships a commit (`HEAD` by default) to every target of the environment in the root `runway.yaml`, through
  runway's `deploy()` with the `encore-cloud`, `eas`, `mintlify` and `cloudflare-workers` providers (STA-1921). A dry run
  prints each target's plan. `--product` keeps the product deploy.

### Patch Changes

- Updated dependencies [0263e54]
- Updated dependencies [f7321ea]
  - @stackra/repo-checks@0.5.0
  - @stackra/runway@0.5.0
  - @stackra/mcp@0.5.0
  - @stackra/gen@0.5.0
  - @stackra/skills@0.5.0
  - @stackra/config@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/support@0.5.0

## 0.4.0

### Minor Changes

- 9ba62fd: `stackra check` has a `hooks` phase after `lint`: it compiles each `.tsx` file in a component home (class components
  become the function components gen emits) and runs oxlint's `react/rules-of-hooks` on the result, reporting each
  finding at the source file and line. The repository lint has that rule off in those homes, so this closes the gap.
- 97ab70b: Add `stackra consumer-gate --core <dir> --checkout <dir> --product <name> --out <dir> [--mode link|pack]` (STA-1813,
  ADR 0500), the product gate on every core train, moved from `tools/scripts/product-gate.mjs`: it points core at a
  scratch copy of a pinned consumer product (`link:` rows, or `--mode pack` with `file:` tarballs of every publishable
  package and a `leak` check that is never allow-listed), runs gen, typecheck, lint, build, test, `test:int` and the
  repo-own format, spell and validate steps, and writes JSON and markdown summaries keyed by product and pin, with an
  environment record and a `reproduce` command. The core tree must be built first and is never written. The matrix
  (`tools/consumer-gate/matrix.yaml`, a `pins` commit per service allowed, a `kind: scaffold` entry not yet run) and the
  allow-list (each entry has a `class`; `security`, `tenant-isolation`, `data-integrity` and `leak` are refused) are the
  repository's data. Exit 0 green, 1 red, 2 setup error.
- 2d76fe8: `stackra dev --tunnel` runs the developer machine's Cloudflare Tunnel beside any dev mode (STA-1909, ADR 0290 decisions 4
  and 5). It starts `cloudflared tunnel run` and stops it when the dev run ends. The token is `CLOUDFLARE_TUNNEL_TOKEN`,
  injected by `infisical run --env=dev --path=/agents`; it reaches `cloudflared` only as `TUNNEL_TOKEN` in that process's
  environment, never on its command line, and the member's dev processes do not inherit it. Without the token the command
  stops with a usage error. The tunnel (`figentra-<dev>`) and its hosts (`<member>-<dev>.figentra.cloud`) are made in
  Cloudflare; the CLI passes no ingress config.
- 7dc644e: `stackra new service` is the one service scaffolder (ADR 0500 decision 4). It writes the root module
  `src/<name>.module.ts` and one passing `createTestingModule` test beside today's files, and no tool config, so
  `pnpm install`, `stackra gen` and `stackra test` pass with no hand edit. `--data` adds the database test peers,
  `@stackra/testing`, an example module (model, migration, a PGlite unit test and one `.int.test.ts`) and a `test:int`
  script. `--repo <path>` names the workspace for every kind; a service written into a folder with no
  `pnpm-workspace.yaml` also gets a minimal workspace root (catalogs, `stackra` pinned to the CLI's version, an
  `.npmrc` for the Stackra registry). `--over` never writes or diffs under `src/`. `stackra test --tier int` runs the
  integration tier of a package or service. The old `tools/scaffold` service template and its `service` kind are
  removed.
- 580b554: The `spec` phase of `stackra check` runs the spec checks of `@stackra/repo-checks` in any repository that has
  `.agents/specs` (STA-1669), instead of calling `tools/scripts/spec-gate.mjs` and `spec-trace.mjs`, so product repositories
  check their specs too. A repository without `.agents/specs` reports the phase as skipped (no specs). `--base`,
  `STACKRA_BRANCH` and `SPEC_GATE_REQUIRE_READY=1` work as before.
- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).
- 1c22c33: `stackra db seed` runs a service's seeders: gen writes `.stackra/entry/seed.ts` (boot, direct database url, no relay loop), `runSeeders` runs `minimal` then the profile, each seeder built by the container in its own transaction with a seed ledger row, skipping a seeder whose source is unchanged (`--again` re-runs). Production refuses `demo`, `test` and `--again` without `--allow-production` and records who ran it. `stackra seed-pack` runs the same step after its records. A service's `boot` takes `url` and `relay` options.
- d065062: Add a local edge for a built web surface (STA-1676). `@stackra/runway`: `LocalEdgeKvDriver`, a file-backed
  `EdgeKvWriter`; `previewServe`, which writes the bundle's `release:` and the shell's `shell:` rows into it with every URL
  on its own origin and serves on 127.0.0.1 as the edge Worker does (the shell page with its import map and startup
  record, the bundle and shell files, and an API proxy for `/api` or given prefixes); `renderShellPage`; and `releaseOf`,
  now shared with `publishProduct`. `@stackra/cli`: `stackra preview serve --surface <key> [--port] [--api]
  [--api-prefix] [--region]`.

### Patch Changes

- d675b4d: `stackra db diff [--json]` compares the member's models with the schema its compiled migrations build, with no
  database and no network. It prints `<module>  <table>  <kind>  <subject>  <expected>  <actual>` per difference (or a
  JSON array) and exits 0 when they agree, 1 on a difference, and 2 when a migration does not compile or replay, or
  `@stackra/database` or PGlite is not installed in the member.
- 2687052: `stackra doctor` no longer checks a spec-kit `specify` pin: Figentra Flow replaced spec-kit (ADR 0510, STA-1850).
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
- bc2c53e: `@stackra/access-log` and `@stackra/achievements` export `./assets/*`, so a host's generated i18n can import their
  `assets/lang` catalogues (TS2307 before). `stackra validate --repository` refuses a package with `assets/lang/` that
  does not export `./assets/*` or leaves `assets` out of `files` (STA-1798).
- 36dbd49: Each package with models of its own exports `<MEMBER>_ENTITIES` from `./node`, which a hosting service's generated
  `registrations.ts` imports to register the package's entities; without it the service failed with TS2305 (STA-1793). `stackra validate --repository` refuses a package with own
  models whose stand-in `./node` barrel misses it.
- 0c16187: Fix the testbed's first apply. The launch template is now declared only with the groups, because EC2 refuses a template whose AMI parameter does not exist yet. The AMI parameter moves to `/imagebuilder/stackra-testbed/ami`, the only prefix Image Builder's service-linked role may write. Boxes get the EC2 key pair that `stackra testbed` connects with. The image steps and the box agent now find the host's mise tools in `/opt/mise`. `stackra testbed` now swaps its SSH allowlist entry with `aws ec2 …-security-group-ingress` (the `ec2` was missing, so a changed IP was never allowed).
- Updated dependencies [0b660e0]
- Updated dependencies [3ce01cf]
- Updated dependencies [1ba7227]
- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [1c22c33]
- Updated dependencies [ff56870]
- Updated dependencies [c9cf778]
- Updated dependencies [b99d4af]
- Updated dependencies [b531c97]
- Updated dependencies [0cf32d7]
- Updated dependencies [457b107]
- Updated dependencies [4561f10]
- Updated dependencies [823d985]
- Updated dependencies [d675b4d]
- Updated dependencies [ca7d004]
- Updated dependencies [1856ee0]
- Updated dependencies [d0b1ef3]
- Updated dependencies [3400ff6]
- Updated dependencies [13b7dff]
- Updated dependencies [aa21e6b]
- Updated dependencies [dbb60dc]
- Updated dependencies [bb08f25]
- Updated dependencies [5f63e58]
- Updated dependencies [c9cf778]
- Updated dependencies [e4383ce]
- Updated dependencies [e457ad6]
- Updated dependencies [d4ae604]
- Updated dependencies [3ace90d]
- Updated dependencies [3bda222]
- Updated dependencies [1a09488]
- Updated dependencies [d065062]
- Updated dependencies [d63eb09]
- Updated dependencies [2e94f1e]
- Updated dependencies [58c7da9]
  - @stackra/gen@0.4.0
  - @stackra/repo-checks@0.4.0
  - @stackra/skills@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/runway@0.4.0
  - @stackra/support@0.4.0
  - @stackra/config@0.4.0
  - @stackra/mcp@0.4.0

## 0.3.0

### Minor Changes

- 7f93c10: Add `stackra smoke --env <environment> [--only web,mobile,desktop] [--app <key> --ios <.app> --android <.apk>
  --template-dir <dir>]` (STA-265): runs Runway's smoke step after a preview deploy, prints one line per result with its
  problems and evidence, and exits 1 when any subject failed, so a promote job that needs it does not run. Runway's
  reusable `runway-smoke.yml` runs it per runner: web on Linux, iOS on the Mac runner, Android on an emulator.
- 5602e63: Add `stackra testbed <verb>` (STA-1626, ADR 0484), the replacement of the Mac script `ci-box`: `run "<session> <what>"
  <dir> "<cmd>"` runs heavy work on a free shared test box (claim, rsync, run under the slot's lock, another box on exit
  75, one retry of a light job after a lost box, the group's desired count raised after two busy minutes), plus
  `status`, `unlock`, `ip`, `ssh`, `sync`, `scale` and `image`. With no healthy box, `run --preset
  verify|e2e|integration --ref <ref>` dispatches the GitHub fallback workflow; `--no-wait` exits 75 instead of waiting.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [d0569d2]
- Updated dependencies [4bdb23b]
- Updated dependencies [ccc0b0f]
- Updated dependencies [d05f876]
- Updated dependencies [c9296d9]
- Updated dependencies [8dead7a]
- Updated dependencies [499effb]
- Updated dependencies [7a2d4cc]
- Updated dependencies [b369e36]
- Updated dependencies [3e7699f]
- Updated dependencies [ae08e09]
- Updated dependencies [4ed7315]
- Updated dependencies [d53babc]
  - @stackra/config@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/gen@0.3.0
  - @stackra/mcp@0.3.0
  - @stackra/repo-checks@0.3.0
  - @stackra/runway@0.3.0
  - @stackra/skills@0.3.0
  - @stackra/support@0.3.0

## 0.2.0

### Minor Changes

- 5fa1a15: Add `stackra ops bootstrap-operator --email <email> [--role] [--env] [--api] [--dry-run]` (STA-1586): calls the
  environment's own `identity.operator.bootstrap@1` on the API origin from the root `runway.yaml` (or `--api`) with the
  bootstrap token in `STACKRA_OPS_TOKEN`, prints granted, already holds or would grant, and exits 1 when no user has the
  email. No database shell or connection.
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

### Patch Changes

- ef51e46: `stackra build` in a service says there is nothing to build (Encore builds it at deploy) and exits 0, so a product's
  root `pnpm build` passes.
  
  `stackra build` in a package runs plain `tsdown` from the member root, which loads the generated config through the root
  shim gen writes, instead of `tsdown --config .stackra/tsdown.config.ts`.
- Updated dependencies [2f56702]
- Updated dependencies [9a2a6b0]
- Updated dependencies [bab9fe1]
- Updated dependencies [9085c41]
- Updated dependencies [32bec80]
- Updated dependencies [c4f295e]
- Updated dependencies [dcde851]
- Updated dependencies [3e4c408]
- Updated dependencies [a4b8844]
- Updated dependencies [d37c08f]
  - @stackra/repo-checks@0.2.0
  - @stackra/gen@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/runway@0.2.0
  - @stackra/mcp@0.2.0
  - @stackra/skills@0.2.0
  - @stackra/config@0.2.0
  - @stackra/support@0.2.0

## 0.1.0

### Minor Changes

- 55e2558: Add `stackra add <kind> <name>[@version]` (ADR 0453, STA-1336): resolves the item in the Stackra registry catalogue
  (`@stackra`, then `@stackra-pro`), checks its tarball's integrity, installs a skill, agent, MCP server or plugin into
  its target (a package through `pnpm add`) and pins it in `stackra-items.lock.yaml`. Add `stackra publish`, which
  checks `stackra.kind` and the `@<scope>/<kind>-<name>` name before `pnpm publish` to the registry. The registry origin
  is a setting (`--registry`, `STACKRA_REGISTRY`, the workspace `.npmrc`, default `https://npm.stackra.figentra.com/`).
  New dependency: `@stackra/skills`.
- 3c548d9: Add `stackra audit:verify <bundle.jsonl> [--key <keys.json>]`, the offline check of an audit proof bundle: every link
  rehashes to its hash and follows the one before, and every checkpoint is ES256-signed by a trusted key and matches its
  link (ADR 0212 decision 3, ADR 0416). Seed packs may now hold `fee-schedule`, `rate-card` and `checklist-template`
  records (ADR 0391, RV-22).
- e344058: Add `stackra db migrate` (applies the member's pending migrations in order, the release step) and `stackra db rollback`
  (reverts the last batch; refused unless the target is a dev, preview or test database). Both run in the member's context
  through its own `@stackra/database/node`, imported dynamically, so the CLI does not bundle MikroORM.
- 640c0dd: `stackra new package|service` names the member from `--scope` (a product key or `@npm-scope`) or the root runway's
  `product.key` (`@figentra/<product>-service-<name>`, ADR 0349 decision 2), writes the stackra/template shape (`#src`
  and `#assets` imports, the `./assets/*` export, `catalog:stackra` versions in a product repository), and gains
  `--over`, which regenerates over an existing member: only missing files are written and authored files get a printed
  diff; `CHANGELOG.md`, `runway.yaml` and `src/` are never touched (STA-1210).
- 2787c1e: Add `@stackra/cli`, the `stackra` binary, thin first. `stackra gen [--check]` runs gen-core on a member or on every
  `stackra.config.ts` member at the workspace root and prints each refusal with its fix. `stackra dev|build|start|
  typecheck|test|lint` run gen, then the member's tool with the config gen wrote into `.stackra/`: Vite, Expo, tsdown,
  Wrangler, the generated Encore app, Mintlify, vitest, Playwright, Maestro, tsc and oxlint, chosen by layout and target;
  at the workspace root they run `turbo run <task>`. `stackra ls [section]` lists the identities a committed manifest
  locks. `stackra mcp`, `stackra mcp sync`, `stackra mcp exec --`, `stackra agents sync` and `stackra agents check`
  wire `@stackra/mcp`. The old `console` command framework is folded in as a small `node:util` `parseArgs` core.
- 145435d: `stackra dev` runs a product with no app members locally. `--surface <s> --os <checkout>` starts the local shell's own
  Vite, which serves the product packages' `./<surface>` entries from source with hot reload (and a landing site's seed
  document from `content`), so gen's bundle mode is no longer needed for a local shell. `--mobile <app> --os <checkout>
  --device <udid>` prepares the app from its template line with Runway's `prepareMobileDev`, prebuilds it and runs a
  Release build on the iOS simulator. `--product --os <checkout>` runs every surface and mobile app of the root runway.
- 6ad4813: Add `stackra settings:diff` and `stackra settings:apply`, which run a settings pack against a scope node through the
  member's `@stackra/settings/node`; `stackra seed-pack` now runs without `--check` against `@stackra/database/node`'s
  seed runner.
- 37e1aa8: Docs site target (stackra-176): gen assembles a docs app's Mintlify root into `.stackra/site` from a typed `DocsConfig`
  (pages in `src/docs`, assets in `src/assets`, snippets in `src/snippets`) with the `docs_*` refusals; `stackra
  dev|build|lint` run Mintlify in the generated site; runway's `MintlifyProviderDriver` (now a `Driver(RunwayProvider)`,
  so runway depends on `@stackra/container`) publishes it as an orphan commit to `targets.mintlify.branch`.
- 2c05f14: Gen runs in two passes so services that consume each other's clients in a cycle can bootstrap (STA-1232). Pass 1
  writes every member's `stackra.manifest.json` without its clients (a consumed service in the same workspace is no
  longer a refusal there); pass 2 writes the clients and the rest against those manifests, in rounds until one writes
  nothing. A refused run still writes its clients and, when only workspace services stand in the way, its manifest.
  New: `stackra gen --manifests` (pass 1 alone), `generate(root, { pass: "manifests" })`, `generateMember(..., { pass })`,
  `emitClients(ir, { pending })` and `MemberIR.workspaceServices`.
- 6a03936: Member metadata for people and agents (ADR 0453 decision 11, amendment of 2026-10-27, STA-1072). `@stackra/skills`
  adds the `package` kind's `tier`, `category`, `runtimes` and `summary` to `StackraManifest` and
  `STACKRA_MANIFEST_SCHEMA`, with the vocabularies `StackraTier`, `StackraCategory` and `StackraRuntime`.
  `@stackra/repo-checks` adds `checkMemberMetadata` (keywords, repository, homepage, bugs, author, engines, the `stackra`
  field against the folder and its turbo tags), `npmMetadataFor`, `turboTagsFor` and `MEMBER_METADATA`, run by the
  `structure` phase in the Stackra repository. `stackra new` writes the field, the tags and `--summary`.
- a1eb70f: A product with no app members builds and deploys from its CI: `stackra build --product [--dry-run]` builds every
  surface's extension bundle against its shell line's import map and every mobile app's EAS build, and writes
  `dist/product/build.json`; `stackra deploy --product --env <environment>` publishes the bundles and host rows, lists
  the landing seeds, submits the mobile builds, and waits on the environment's approval (`--approved`). Runway adds
  `buildProduct`, `deployProduct`, `workspacePackages` and `exportSourceOf`; the mobile job takes `buildOnly` and `packages`.
- 68ae29e: Search index registry and reindex jobs (ADR 0404 d3, ADR 0221 d7): `search.indexes` with `SearchIndexState`,
  `SearchIndexRegistry` (`list`, `invalidateChanged`, `begin`/`progress`/`finish`), `searchFacetHashOf`, resumable
  `SearchIndex.reindex({ after, since, onBatch })`, the `reindexSearch` and `reindexSemantic` work that the reindex jobs
  of `@stackra/data-maintenance` run, and the `stackra search:reindex [Model] [--scope-id --scope-path] [--since]
  [--semantic]` and `stackra search:status` commands through the member's `searchReindex` (of
  `@stackra/data-maintenance/node`) and `searchStatus` runners.
- 659b103: Add `stackra new <package|service|seed-pack> <name>`, which writes members in the programming model v3 shape and
  product seed pack skeletons, and `stackra seed-pack <product>`, which checks a `seed-pack:<product>` (`--check`) or
  seeds its `minimal`, `demo` or `test` profile through the member's seed runner, writing only new and changed
  seed-owned records and never a record a tenant changed.

### Patch Changes

- 6f757ed: `stackra new service` declares `@stackra/app` and `@stackra/container`, which the server entry and the Encore app gen
  writes import, so a fresh service passes
  `stackra gen`'s generated-dependency check. `stackra build` in a package gen wrote no entry for, with no tsdown config of
  its own, says there is nothing to build and exits 0 instead of failing in tsdown.
- c2da3a7: `stackra search:reindex` loads `searchReindex` from the member's `@stackra/data-maintenance/node`, where the reindex
  jobs now live; `stackra search:status` still loads `searchStatus` from `@stackra/search/node` and needs no add-on.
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
- 49c7944: Breaking rename for unique public names (STA-1383): the `stackra` field type of a registry item's `package.json` in
  `@stackra/skills/contracts` is `StackraPackageField`, so `StackraManifest` is only `@stackra/contracts`' type of a
  member's committed `stackra.manifest.json`. `STACKRA_MANIFEST_SCHEMA` keeps its name.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [854d7a9]
- Updated dependencies [0abe92d]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [94ae85f]
- Updated dependencies [62c7ae1]
- Updated dependencies [37e1aa8]
- Updated dependencies [cc8db5e]
- Updated dependencies [bbec10c]
- Updated dependencies [c857043]
- Updated dependencies [0a38324]
- Updated dependencies [9fa326c]
- Updated dependencies [3840889]
- Updated dependencies [3730669]
- Updated dependencies [fb11778]
- Updated dependencies [f55eced]
- Updated dependencies [9c799c4]
- Updated dependencies [165fae0]
- Updated dependencies [957fe36]
- Updated dependencies [cda22dd]
- Updated dependencies [a45aec8]
- Updated dependencies [727e5f7]
- Updated dependencies [783fb5b]
- Updated dependencies [401d703]
- Updated dependencies [a3611b4]
- Updated dependencies [2562581]
- Updated dependencies [cac7c42]
- Updated dependencies [d5b457f]
- Updated dependencies [2c78113]
- Updated dependencies [2787c1e]
- Updated dependencies [ca33793]
- Updated dependencies [c868bad]
- Updated dependencies [640ae17]
- Updated dependencies [7cbd46d]
- Updated dependencies [0f3325f]
- Updated dependencies [d7c5bf2]
- Updated dependencies [8c52f12]
- Updated dependencies [4f92d09]
- Updated dependencies [1ab0f73]
- Updated dependencies [2c05f14]
- Updated dependencies [780b049]
- Updated dependencies [a78c614]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [2787c1e]
- Updated dependencies [835e1d2]
- Updated dependencies [1c6c2e2]
- Updated dependencies [6a03936]
- Updated dependencies [830ea4a]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [954bf08]
- Updated dependencies [0a20a9f]
- Updated dependencies [8b38906]
- Updated dependencies [1b4effa]
- Updated dependencies [a1eb70f]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3b19f6d]
- Updated dependencies [de58cb5]
- Updated dependencies [3047b44]
- Updated dependencies [512884e]
- Updated dependencies [a32b62d]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [f746759]
- Updated dependencies [3ccd0ab]
- Updated dependencies [769adee]
- Updated dependencies [4135a5a]
- Updated dependencies [c927e35]
- Updated dependencies [29c2d3e]
- Updated dependencies [2787c1e]
- Updated dependencies [8d304d6]
- Updated dependencies [e344058]
- Updated dependencies [a183131]
- Updated dependencies [fbf8fa4]
- Updated dependencies [4ea8dd0]
- Updated dependencies [3a5d71d]
- Updated dependencies [3649655]
- Updated dependencies [c526bed]
- Updated dependencies [fd13f0e]
- Updated dependencies [2787c1e]
- Updated dependencies [55e2558]
- Updated dependencies [49c7944]
- Updated dependencies [fa41d2d]
- Updated dependencies [088998e]
- Updated dependencies [e756399]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [5e8114b]
- Updated dependencies [8a1be69]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
  - @stackra/gen@0.1.0
  - @stackra/config@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/runway@0.1.0
  - @stackra/mcp@0.1.0
  - @stackra/repo-checks@0.1.0
  - @stackra/skills@0.1.0
  - @stackra/support@0.1.0

Written by Changesets on release; never edited by hand.
