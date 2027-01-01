# @stackra/runway

<!--
Stackra file contract:
Purpose: the package's reader guide: runway format version 3, the topology placement check, deploy, the runway facts
         readers, and how integration events fan out between the services a topology places.
Boundary: documentation only; the event topics and subscriptions are gen's output, not this package's.
Runtime: none
Governing contract: ADR 0296; ADR 0352; ADR 0400; ADR 0444 (the tools stack block); ADR 0148 (decisions 3 and 6);
                    ADR 0260 (decision 4); ADR 0441 (decision 3: surfaces, mobile); ADR 0439 (the mobile job); ADR 0545
                    (white-label store accounts, STA-3734); ADR 0436;
                    ADR 0441 as amended (D17 the brand step, D19 the capture job); STA-863 (lanes); ADR 0453
                    (decision 6: `providers.npm.registry`); ADR 0437 and app-shells 4.2, 5.3, 15 and 16 (the publish
                    step, stackra-07).
-->

Runway format version 3 as code: the schemas of the root runway (WHERE things run and how they are packed) and of the
app and service member runways (WHAT a member needs), the topology placement check, and the readers that generated
tool configs call so no port, origin or feed URL is typed outside a `runway.yaml`.

**Tier:** `tier:lib` (`packages/developer/runway`). Entries `.` and `./node`, plus the asset paths
`./schema/{root,app,service}.json`. Depends on `@stackra/contracts`, `@stackra/validation`, `@stackra/config`, `@stackra/container`, `@stackra/app`
(its `./contracts` only: the `EdgeKvWriter` port and `EdgeKvPrefix`), zod and yaml.

## What is here

| Entry       | Symbol                                                                                                                                                      | Use                                                                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`         | `baseUrlOf(member)`                                                                                                                                         | a member's dev origin: the generated Playwright `baseURL`                                                                                                              |
| `.`         | `devPorts(member)`                                                                                                                                          | dev origin, port, host and Electron dev ports: the generated Electron entry                                                                                            |
| `.`         | `updateFeed(member)`                                                                                                                                        | the desktop update feed of the build's environment, or `null` in dev                                                                                                   |
| `.`         | `parseRunway(kind, document, source?)`                                                                                                                      | check a parsed runway against its version 3 schema                                                                                                                     |
| `.`         | `checkPlacement(root, members)`                                                                                                                             | every topology placement failure, for `stackra validate`                                                                                                               |
| `.`         | `plannedExtensions(services, environment, members?)`, `createExtensionsScript(extensions)` | the approved Postgres extensions a server's services name, and the idempotent psql script the infra runs with the admin login before migrations, in `template1` and every database (ADR 0160 note of 2026-11-26) |
| `.`         | `poolMaxOf(root, service, member, environment)`                                                                                                             | one instance's share of the service's `poolBudget`, handed over as `DATABASE_POOL_MAX` (ADR 0473)                                                                      |
| `.`         | `previewDatabaseOf(root, branch)`, `previewSeedStep(database, product)`, `PreviewDatabaseBrancher`, `PreviewDatabaseSource`                                 | how a pull request's preview gets its database (seed pack or Neon branch), its seed command, and the branching port                                                    |
| `.`         | `checkRegions(root)`, `regionsOf(root, environment)`, `resolveRegion(root, name)`, `REGION_PRESETS`                                                         | region failures for `stackra validate`; an environment's resolved regions; what one `region` name stands for (a `regions` key, a preset, or an AWS or GCP region id) |
| `.`         | `environmentSizesOf(root, env)`, `TIER_SIZES`, `EnvironmentTier`, `CacheMode`, `EnvironmentSizes` | the sizes an environment runs at: its `tier` (production defaults to `launch`, the rest to `staging`; the finance tiers of 2026-11-06) with its own `shared.database`, `shared.cache` and `shared.network` keys over it. Encore Cloud applies them from its dashboard, so they are the desired values a drift report compares |
| `.`         | `checkEnvironmentRegion(root)`, `deprecatedFields(root)`, `unusedCloudOptIns(root)`, `RegionKey` | a product's staging or production with no `region`, a `region` that resolves to nothing, a Google Cloud environment with no project (`providers.gcp.projects`, or `providers.gcp.project: true`), or a t4g or m6g cache class in me-central-1 (it lacks them); deprecated fields still set (`providers.aws.region`, `providers.aws.accounts`, an environment's `cloud`) and an AWS account opt-in (`providers.aws.account: true`) no AWS environment uses, which `validate` warns about; `RegionKey` is the named presets |
| `.`         | `checkPorts(root, members)`, `PortIssue`                                                                                                                    | every duplicate effective dev port across the repository lanes, both owners                                                                                            |
| `.`         | `RunwayCloud`                                                                                                                                               | `aws`, `gcp`: the cloud a region names                                                                                                                                 |
| `.`         | `runwayJsonSchema(kind)`                                                                                                                                    | the zod schemas as JSON Schema, tested against the shipped canonical files                                                                                             |
| `.`         | `deployTargets(root, environment)`                                                                                                                          | every place a release lands, in release order (regions, dedicated tenants)                                                                                             |
| `.`         | `deploy`, `promote`, `rollback`                                                                                                                             | ship, promote and roll back a release through the providers                                                                                                            |
| `.`         | `WORKER_VERSION`, `WorkerVersionProof`, `servedVersionProblem` | the Worker deploy's version proof: the `x-stackra-version` header, the `/-/version` route, the override header and the check of one answer (STA-2786) |
| `.`         | `withDeployLock`, `DeployLock`, `RunwayLockedError`                                                                                                         | one apply per environment at a time (ADR 0435)                                                                                                                         |
| `.`         | `RunwayProvider`                                                                                                                                            | the provider port: plan, apply, verify, rollback and current (ADR 0352 d3)                                                                                             |
| `.`         | `RunwayConfig`, `RunwayConfig$`                                                                                                                             | what the providers need beyond the runway: the engine's working tree, the mobile and docs folders (key `runway`)                                                        |
| `./node`    | `EncoreCloudProviderDriver`, `EasProviderDriver`, `FumadocsProviderDriver`, `StaticSiteProviderDriver`                                                      | the `encore-cloud`, `eas`, `fumadocs`, and `static-site` providers                                                                                                     |
| `./node`    | `runProgram`, `CommandRunner`                                                                                                                               | how a provider runs its CLI, with no shell                                                                                                                             |
| `./node`    | `runMobileJob(request)`, `startWhiteLabelJob(request)` (the `white_label.build.requested.v1` starter), `whiteLabelVariantOf(event)`, `MobileJobRequest`, `MobileJobResult`, `MobileConnectionLookup`, `MobileRequirementsGate`, `WHITE_LABEL_DISTINCTNESS_DEFAULTS`                                                                                              | the mobile job: Expo config from `mobile`, capability stripping, EAS build                                                                                             |
| `./node`    | `onboardMobile(request)`, `MobileOnboardRequest`, `MobileOnboard`, `OnboardStep`, `easJsonOf`, `toolVersionOf`                                              | mobile onboarding (ADR 0482): ids, EAS, Apple, Google, Firebase, Sentry, signing, push, stores; see below                                                              |
| `./node`    | `Asc…`, `GooglePlay…`, `ExpoGraphql…`, `GoogleCloud…`, `FirebaseManagement…`, `SentryApi…` drivers, and a `Memory…` driver of each (`MemoryVaultWriter…` only for `VaultWriter`) | the real and memory drivers of the onboarding ports (`.`: `AppleDeveloper`, `PlayConsole`, `ExpoProjects`, `GoogleCloud`, `Firebase`, `SentryProjects`, `VaultWriter`) |
| `./node`    | `checkoutLine(request)`, `shellReleaseOf`, `LINE_CHECKOUT_SETTINGS`, `LineSource`, `LineCheckout`, `ShellManifest`                                          | the template line step: a line's highest release from the registry (or a local checkout) into a folder (ADR 0481)                                                      |
| `./node`    | `dryRunCommand(options)`, `DryRunEdgeKvDriver`                                                                                                              | dry runs: every command and KV write recorded, local outputs still written                                                                                             |
| `./node`    | `runBrandStep(request)`, `committedBrandOutputs`, `BRAND_STEP_SETTINGS`, `BrandStepRequest`, `BrandStepRun`                                                 | the brand step: @stackra/brand-kit per surface, app and white-label scope; the committed-outputs check                                                                 |
| `./node`    | `screenshotCaptureJob(request)`, `runScreenshotCapture`, `SCREENSHOT_CAPTURE_DEFAULTS`, `ScreenshotCaptureJob`, …                                           | the store-screenshot capture job on a Mac CI runner                                                                                                                    |
| `./node`    | `smokePreview(request)`, `PlaywrightSmokeDriver`, `MaestroSmokeDriver`, `ElectronSmokeDriver`, `SmokePreviewRequest`                                        | the smoke step after a preview deploy (STA-265); the `SmokeDriver` port and smoke types are `.`'s                                                                      |
| `./node`    | `launchCheckJob(request)`, `runLaunchCheck`, `LAUNCH_CHECK_DEFAULTS`, `LaunchCheckJob`, `LaunchCheckRequest`                                                | the mobile launch check: Maestro flows on a CI simulator or emulator (STA-265)                                                                                         |
| `./node`    | `publishProduct(request)`, `pullRequestPreviewHost(product, n, zone)`, `PULL_REQUEST_PREVIEW_SETTINGS`, `ProductPublishRequest`, `ProductPublishResult`                                                                                  | the publish step: bundles to R2, platform `host:`/`wellknown:` rows, the `release:` pointer or the canary                                                              |
| `./node`    | `publishShell`, `promoteCanary`, `canaryVerdict`, `EDGE_PUBLISH_SETTINGS`, `EdgeCanary`, `CanarySample`, …                                                  | the shell canary list and health-gated promotion of release and shell canaries                                                                                         |
| `./node`    | `checkShellCompatibility(request)`, `checkOpsReview(review)`                                                                                                | the shell compatibility gate and the ops second-reviewer gate                                                                                                          |
| `./node`    | `platformRows`, `readBundles`, `uploadBundle`, `bundleSurfaces`                                                                                             | the publish step's parts: rows from the root runway, built bundles, the R2 upload, the surfaces that bundle                                                            |
| `./node`    | `WranglerEdgeKvDriver`, `EdgeKvConfig`, `EdgeKvOptions`                                                                                                     | the `wrangler` driver of `EdgeKvWriter` (@stackra/app) and the namespace it writes                                                                                     |
| `./node`    | `NeonPreviewDatabaseDriver`                                                                                                                                 | the `neon` driver of `PreviewDatabaseBrancher`: `neonctl` creates, connects to and deletes a preview's branch                                                          |
| `./node`    | `capabilityConfig(catalogue, flags)`, `MobileCapability`, `MobileStoreAccount`, …                                                                           | what a template line keeps and strips for a product's capability flags                                                                                                 |
| `.`         | `RunwayKind`, `RunwayEnvironment`, `TopologyMode`, `RequirementEngine`, `CacheEviction`                                                                     | enums                                                                                                                                                                  |
| `.`         | `RunwayInvalidError`, `RunwayUnresolvedError`, `RunwayDeployFailedError`                                                                                    | errors                                                                                                                                                                 |
| `./node`    | `definesFor(member, environment)`                                                                                                                           | the bundler `define` map: public vars and the injected runway facts                                                                                                    |
| `./node`    | `devServer(member)`                                                                                                                                         | the Vite `server` block from the dev facts                                                                                                                             |
| `./node`    | `writeDevFacts(root, lane)` | writes `.stackra/dev/ports.json`, the inverse of `readDevFacts` (`stackra dev` calls it) |
| `./node`    | `readRunway(file, kind)`                                                                                                                                    | read, YAML-parse and check one runway file                                                                                                                             |
| `./schema/` | `root.json`, `app.json`, `service.json`                                                                                                                     | `$schema: "@stackra/runway/schema/app.json"` in a runway file                                                                                                          |

The old `./ports` entry is folded into `.` and the old `./vite` entry into `./node` (ADR 0127, 2026-10-24 note).

## The two files

A member runway states what the member needs: `requires` (an engine ADR 0296 lists: `postgres`, `valkey`, `s3` or
`sns-sqs`, and a `reason` when `dedicated`), secret names, `health`, its release block, and per environment its port,
vars, config values and sizes.
It never holds `member`, `deployable`, `isolate`, `group`, `cpu`, `memory` or `instances`; those fail the schema. The
root runway states where members run: providers, destinations, shared pools, defaults and each environment's
`topology`. In a grouped environment every service member sits in exactly one group, or in the `default` group;
`checkPlacement` reports what is not. `checkRequires(root, service)` reports each `valkey` requirement that no environment's
cache driver serves (`config.cache.driver`, in the member or the root's `defaults.service.config`).
`checkActionStores(root, service, manifest)` reports each deployed environment (`preview`, `staging`, `production`)
that keeps an action store the member's generated manifest binds (`actions.IdempotencyStore`,
`actions.RateLimitStore`) in `memory`: set `config.actions.stores.idempotency` and `.rateLimit` to `postgres` or
`valkey`, in the member or the root's `defaults.service.config`, and to a driver the manifest lists as a candidate of
the port (`postgres` comes with `@stackra/database`). `@stackra/actions` refuses the same thing at boot, where gen's
`#stackra/runway-config` delivers these values (STA-2798).

A `config` block never sets a field only the runtime may set: `checkRuntimeOnlyConfig(document, fields)` reports each
one, where `fields` are the `env` rows that the manifests the files configure map to a safety-critical variable
(`runtimeOnlyFields`, or `runtimeOnlyFieldsOf(root)` from `./node`). The running environment (`STACKRA_ENVIRONMENT`)
is the first such field: it comes from the platform or the runtime, never from a runway file (STA-2844).

A `config` block never sets a field only the runtime may set: `checkRuntimeOnlyConfig(document, fields)` reports each
one, where `fields` are the `env` rows that the manifests the files configure map to a safety-critical variable
(`runtimeOnlyFields`, or `runtimeOnlyFieldsOf(root)` from `./node`). The running environment (`STACKRA_ENVIRONMENT`)
is the first such field: it comes from the platform or the runtime, never from a runway file (STA-2844).

`providers.npm` is typed: `registry` (an `https://` URL ending in `/`) is where the repository's packages publish,
and `scope` the npm scope it owns. For Stackra that is `https://npm.stackra.figentra.com/` (the registry's second host; its main host is `npm.figentra.com`) and `@stackra` (ADR 0453);
the release workflow's `registry` input carries the same value to `runway-npm.yml`, and no member's `publishConfig`
names a registry.

```ts
import { checkPlacement } from "@stackra/runway";
import { readRunway } from "@stackra/runway/node";

const root = readRunway("runway.yaml", "root");
const issues = checkPlacement(root, ["commerce", "notifications"]); // [] when every member is placed
```

## Root defaults, the hosting preset and `runway show`

Runway's root defaults are one table, `RUNWAY_DEFAULTS`: each key has a level (`RunwayKeyLevel`, must have or
recommended) and, where Runway has one, a default value. The loaders (`readRunway`, `readRunways`) lay the root file
over it: a root that names no environment gets dev, preview, staging and production; a root that names some gets
exactly those; a root with no `environments` key gets none, so the schema still refuses it. The one-line `hosting`
preset (`HostingPreset`; `compose`, self-hosting on one Docker host, when absent) gives each deployed environment that
writes no `destinations` block its services destination. A value the file writes always wins, so a root that writes
every default out resolves exactly like one that writes `environments: {}`. The published `schema/root.json` carries
the same values as its `default`s and marks every description "Must have:", "Recommended:" or "Optional:".

Behaviour change in 0.34.0: a dev environment that omits them gets `lanes.portStep: 100` (it was 0) and reserves the
gateway ports 4000 and 9400. To keep the old values, write `lanes: { portStep: 0 }` and keep members off 4000 and 9400,
or set `infra.gateway.port` and `dashboard` to the ports in use.

`stackra runway show [--resolved] [--member <name>] [--diff] [--json]` prints a runway file with each value's source
(`built-in`, `preset`, `root` or `member`); `--diff` lists the keys written with the default value and the must-have
and recommended keys still without one. `compareWithDefaults`, `resolveRootRunway`, `resolveMemberRunway` and
`renderResolvedRunway` are the same steps as functions.

The `providers.encore` block is removed in 0.34.0: a root that holds it is refused with `runway_engine_block_removed`
(`ENGINE_BLOCK_REMOVED`) by every reader. Delete it.

## Surfaces, mobile apps and ops contributions

A product's root runway names what it ships into the OS shells (ADR 0441 decision 3, ADR 0436): `surfaces` maps a
surface key (`console`, `landing`, `till`, `portal`, …) to its shell line (`os/console@3`), an optional `preset`, the
product `packages` the shell loads, its `host` or `hosts` (at most one `canonical`) and a landing site's `content`.
`surfaces.ops` is different: the OS ships the one ops console, so a product only `contributes` to it, and only
declaratively: a package name, or `{ package, panels, resources, widgets }` whose entries are a `key`, a registered
`block` id (`os/table`), a `title` and data `props`. A `shell`, `component`, `entry` or a module path as a block fails
(app-shells 16.7). `mobile` maps an app key to its template line, packages, `assets` and `store` paths, identity,
capability flags, `tablet`, store accounts, EAS project and `whiteLabel` (the entitlement and the `managed` /
`bring-your-own` modes of the tenant-started per-tenant build, ADR 0439). Every asset path sits inside `assets/`.
An app runway's `release.mobile.whiteLabel` takes `true` or the same `whiteLabel` block.

## Resources and workloads

`resources.<name>` declares a managed resource (`postgres` with `engine: rds | aurora` and a major `version`, or
`queue`, `topic`, `cache`, `bucket`) and `workloads.<name>` a container (an image pinned by digest, `port`, `health`,
`expose: internal | public`, `uses`, public `env`, `secrets` names, an optional `command` that replaces the image's
default arguments, `aliases` that hand the image a resource variable under the name it reads, and a required
`reason`). Both size per environment
(`small`, `medium`, `large`; `small` where unsized), a workload also `scale`s per environment, and
`environments.<env>.limits.monthly` caps the plan's estimate (ADR 0493). A service runway names the resources it uses
(`uses`); a workload's `uses` must name a declared resource. Kafka, OpenSearch and SES are reserved and refused.
@stackra/infra-aws-runtime plans and declares them.

### Service principals

A `service_principal` resource is the identity one calling service uses for service-to-service calls (STA-3586). It
names the caller as `key` (`<product>.<member>`), its `svc_` public `id` (the one OS access grants name), an optional
tenant (`scopeId`) and, when a member of this repository calls with it, that member (`caller`). It is not a cloud
resource, so infra plans nothing for it. A service member accepts calls from a principal by naming it in its `uses`.

`runway principals <env>` prints each principal's ZITADEL service account (`svc.<product>.<member>.<env>`), the
caller's Worker and key secret, and what each member accepts. With `--apply`, in a CI job only, it creates a missing
account for each caller (the `ServiceAccounts` port: `ZitadelServiceAccountsDriver`, or the memory driver in tests),
writes a new account's key file blind as the caller's Worker secret (`IDENTITY_SERVICE_ACCOUNT_KEY`, or the name the
caller's `identity.service_tokens.keySecret` gives; the `VaultWriter` port's `WranglerWorkerSecretsDriver`), and prints
each receiving member's `identity.service_principals` rows; `--write` puts them in its `runway.yaml`, where
`@stackra/identity`'s `ConfigServicePrincipalsDriver` reads them. An existing account keeps its key unless `--rotate`,
or unless it has none or its key expires within 30 days (half of `--key-days` at most): then it gets a new one, so a
scheduled run keeps keys from running out. A new key does not revoke the older ones; a key issued but not written stops
the run, naming `--rotate`.

### Cloudflare queues, buckets and KV namespaces

`runway resources <plan|apply> <env> [--names]` creates the Cloudflare account resources the Worker members bind
(STA-3856): a generated service's queues from gen's facts (with the environment prefix, and a dead letter queue for each
consumed one), its R2 buckets and KV namespaces, and a hand-written member's `wrangler.jsonc` queues, buckets and
placeholder KV ids. The plan is `cloudflareResourcePlanOf` (pure); `provisionCloudflareResources` (the stage
`stackra runway up` calls) lists each kind once and creates only what is missing through the `CloudflareResources` port
(`CloudflareApiResourcesDriver`, or the memory driver in tests), which has no delete. `--names` calls nothing. `apply`
records each bucket name and KV namespace id in `.stackra/runway/cloudflare-resources.<env>.json`, which
`cloudflareResourceEnvOf` reads back as the Workers deploy's variables.

### Identity bootstrap

`runway identity <plan|apply> <env>` (STA-3856) bootstraps the ZITADEL instance that serves `<env>` from the root
runway's `providers.zitadel.bootstrap` block: the organisation, the project (its id is the bearer audience), one OIDC
app per member key (`bff`: a confidential web client; `native`: PKCE), the admin machine user with its instance roles and
token, and the auth-events Actions v2 target. `plan` calls nothing. `apply`, in a CI job only, goes through the
`IdentityProviderAdmin` port (`ZitadelIdentityProviderAdminDriver`, or the memory driver in tests) and writes each
issued value blind through the `VaultWriter` port (`InfisicalVaultWriterDriver`) to this product's own `/runtime` in
each vault environment the instance serves (`vaultLayoutOf`: `production` is `prod`), and to each consumer folder
`bootstrap.vault` lists that takes its name: `STACKRA_BEARER_AUDIENCE`, `IDENTITY_BFF_CLIENT_SECRET`,
`IDENTITY_IDP_ADMIN_TOKEN` and `IDENTITY_IDP_EVENTS_SIGNING_KEY` by default. A re-run issues nothing, unless `--rotate`
or an admin token runs out; `--write` replaces `ref:identity.projectId.<instance>` in `runway.yaml` with the project id.
`stackra runway up` calls the same stage, `applyIdentity(plan)`.

## Template lines

A root runway names each surface's shell and each mobile app's template as a line, `<owner>/<name>@<major>`. A line is
the package `<scope>/<owner>-<name>` on the Stackra registry at versions `<major>.x.y` (ADR 0481): `os/mobile@3` is
`@figentra/os-mobile@3.x.y`. `checkoutLine` reads the highest release of the major with `npm view`, packs and unpacks
it into `into` (or copies `local`, a checkout of the line's own package), and with `git: true` makes the folder a git
checkout of that release. `shellReleaseOf` reads a checked-out shell's `dist/shell.json` and answers the
`shell:<surface>:<major>` release with its entry and import map under `<origin>/shells/<surface>/<major>/<version>/`.
Runway names no scope itself: the deploy workflow passes it, and the product checkout's `.npmrc` maps it.

```ts
import { checkoutLine, dryRunCommand, DryRunEdgeKvDriver, shellReleaseOf } from "@stackra/runway/node";

const shell = await checkoutLine({ line: "os/console@3", scope: "@figentra", into: ".stackra/shells/console" });
const next = shellReleaseOf(shell, "https://assets.figentra.com");

// A dry run: nothing reaches npm, git, EAS, wrangler or KV; the generated config is still written.
const run = dryRunCommand();
await runMobileJob({ …, templateDir: ".stackra/mobile/app", line: { scope: "@figentra", local: "../os/apps/mobile" }, run });
```

## A product's build and deploy

`buildProduct(request)` (`./node`) builds a product with no app members: per web surface it checks the shell line out
(`.stackra/lines/<surface>`), writes a bundle entry that loads each package's `./<surface>` export (a preset surface,
such as `portal`, loads `./portal`), has the given bundler (the CLI's Vite one) build it against the shell's import map
into `dist/bundles/<surface>/<sha12>/` and writes `bundle.manifest.json`; per mobile app it runs the mobile job with
`buildOnly` and `packages` (each product package at its version joins the template's dependencies and its product
module), and it writes `dist/product/build.json`. A dry run records the EAS builds and plans the bundles; the template
checkouts and the generated config are still written. `deployProduct(request)` reads that manifest and publishes it
(`publishProduct`), lists each landing surface's seed documents (the import into experience is not wired yet), submits
each EAS build after checking the app's store accounts, refuses an environment with a `deploy.approval` unless
`approved`, and writes `dist/product/deploy-<env>.json`. The CLI's `stackra build --product` and `stackra deploy
--product` are the commands a product's CI calls.

## The mobile job

`runMobileJob` (`./node`) builds one app of the root runway's `mobile` from the OS mobile template (ADR 0439). A merge
starts it with no variant; an OS event for a scope starts a white-label build with a `variant` (the scope id and the
identity from the scope's brand and listing data). The caller either checks out the app's template line into
`templateDir` itself, or passes `line` (the registry scope, or a `local` checkout) and the job checks it out there with
`checkoutLine`, commits the config it writes and builds that commit; the caller resolves the store accounts with `storeAccountsOf` from `@stackra/infra-mobile` (the scope's connected App Store
Connect key or Google Play service account, else the platform account in `mobile.<app>.stores`).

1. Checks the app exists, every platform it targets has a store account, a variant's app has `whiteLabel` and offers
   the mode each account needs (`managed` for a platform account, `bring-your-own` for a scope's), and the app names
   `eas.channel`.
2. Enforces ADR 0545 (Apple guidelines 4.2.6 and 4.3 for white-label apps, decision 6) on a white-label build, before
   any checkout or write, and refuses once with every problem, naming the ADR and the ways forward
   (`RunwayUnresolvedError`):
   - under the platform's App Store account (`owner: "platform"`): always refused. `apple-guidelines.json` no longer
     unlocks it, and `buildOnly` does not either. The member connects its own App Store Connect key, or joins the
     product's picker app;
   - under the platform's Google Play account: refused while `mobile.<app>.whiteLabel.platform.playMemberBinaries` is
     off (absent or `false`, the default; only the owner turns it on, per product);
   - under the scope's own accounts (`owner: "scope"`), unless `buildOnly`: the caller passes `connections`, a
     `MobileConnectionLookup` (`./node` port type; `@stackra/infra-mobile` implements it over the scope's connection
     store). The job refuses without it (fail closed); while a Connection is not in the vault; while the App Store
     Connection names no Apple team, or a team in `whiteLabel.platform.appleTeams` or the app's own
     `identity.ios.team`, or no platform team is named at all; while the variant names no `member.legalName`, or its
     `listing.seller` is not that legal entity or its `listing.copyright` does not name it; and while a distinctness
     question has no recorded answer in `listing.distinctness`. The questions are `whiteLabel.distinctness`, else
     `WHITE_LABEL_DISTINCTNESS_DEFAULTS` (`name_and_brand`, `own_content`, `features`, `support_url`,
     `privacy_url`).

   The product's picker app (ADR 0545 decision 2) is a product app with no variant, so it builds through the ordinary
   job under the platform's accounts and meets none of these checks. `WHITE_LABEL_PUBLISHING_WORDS` (`.`) is the
   console's mobile settings text on the choice, in English and Arabic.

   ```yaml
   mobile:
     shopper:
       whiteLabel:
         modes: [bring-your-own]
         platform:
           appleTeams: [ABCDE12345] # every Apple team id that is Figentra's
           playMemberBinaries: false # ADR 0545 decision 4; the owner's to turn on
         distinctness: [name_and_brand, own_content, features, support_url, privacy_url]
   ```

3. A white-label build under a scope's own store account (`owner: "scope"`) waits on the Requirements Center (ADR 0545
   open question 3, STA-3735): the caller passes `requirements`, a `MobileRequirementsGate` (`./node` type) that
   answers which required items of the scope are not done for a store (`@stackra/requirements` provides one
   structurally; runway does not depend on it). The job asks it per own-account store before any checkout or write and,
   when any item is open, refuses once, listing every store's items as `title (id)` and pointing the member at the
   console's Requirements Center (`/requirements`). With no gate it refuses too (fail closed). A `buildOnly` run is
   gated as well, so no own-account binary is built while items are open; a build without a variant and a
   platform-owned account never ask it.
4. Reads the template line's `capabilities.json` (flag to `modules`, `plugins`, `ios.infoPlist`, `ios.entitlements`,
   `android.permissions`); `capabilityConfig` refuses a flag the line does not offer and lists what every other flag
   brings, except what an enabled flag also declares. `com.google.android.gms.permission.AD_ID` (which Play
   Services merges in on its own) is always blocked; to keep it, add an ads or attribution flag whose
   `android.permissions` lists it to the template line's `capabilities.json` and enable it in the app's
   `capabilities`.
5. Refuses the build when a linked native module (the template's dependencies, less the modules the disabled flags
   leave out of autolinking) lacks an iOS purpose string, in the base config or in a locale file `expo.locales`
   names (`checkPurposeStrings`, with `LINKED_PURPOSE_STRINGS` and `PLUGIN_PURPOSE_OPTIONS`). Apple would refuse
   the upload with ITMS-90683 only after the build; the error names each key, the module and the locale.
6. Writes the template checkout's `app.json`: the runway identity (name, bundle id, package, scheme, `applinks:` and
   verified intent filters for `links`, tablet), slug `<project>-<app>`, runtime version from the template line, the
   EAS project and update URL, the enabled flags' plugins, and the disabled flags' plugins, Info.plist keys and
   entitlements removed and Android permissions blocked; with `apple` in `mobile.<app>.signIn.social`, `usesAppleSignIn`
   and the `com.apple.developer.applesignin` entitlement; and `package.json` `expo.autolinking.exclude` with their
   native modules. Nothing is merely hidden at run time.

`mobile.<app>.signIn.social` lists the app's social sign-in providers (`@stackra/identity`'s `externalProviders` keys,
national ID services excluded). Every app ships to iOS, so `parseRunway` refuses a non-empty list without `apple`
(App Store guideline 4.8, STA-1578): `signIn: { social: [google, apple] }`. 7. Starts `eas build` on the app's channel through `EasProviderDriver` from the checked-out commit.

```ts
import { storeAccountsOf } from "@stackra/infra-mobile";
import { readRunway, runMobileJob } from "@stackra/runway/node";

const root = readRunway("runway.yaml", "root");
await runMobileJob({
  repository: ".",
  app: "shopper",
  templateDir: ".stackra/mobile/shopper",
  sha,
  environment: "production",
  stores: storeAccountsOf(root.mobile!.shopper!, connections),
  variant: {
    scope: "scope_42",
    identity: { name: { en: "Acme" }, ios: { bundleId: "com.acme.shop" } },
    member: { legalName: "Acme Trading LLC" },
    listing: {
      seller: "Acme Trading LLC",
      copyright: "© 2026 Acme Trading LLC",
      distinctness: { name_and_brand: "…", own_content: "…", features: "…", support_url: "…", privacy_url: "…" },
    },
  },
  // ADR 0545: the scope's Connections and their Apple team, from the vault (ids and team ids only, never a key).
  connections: async ({ scope, store, connection }) => vault.storeConnection(scope, store, connection),
  // STA-3735: the scope's open required items per store, from the Requirements Center.
  requirements: async ({ scope, store }) => center.missing(scope, store),
});
```

The job also writes the checkout's `eas.json` (`easJsonOf`: `development`, `preview` and the channel's profile over
a `base` with the product's exact `mise.toml` pins) and copies the app's Firebase config files from its `assets` folder
beside `app.json` (`googleServicesFile`). Not yet in the job: store submission (`deployProduct` does it), wiring the brand step's icon and
splash into the Expo config (the step builds them, see below), installing the app's `packages`, per-locale store names, the app-link files
on the edge, and the app id pattern check of ADR 0439 decision 6.

## Mobile onboarding

`onboardMobile` (`./node`, ADR 0482) runs every step for one app and reports each as `done`, `planned`, `manual` or
`blocked`: `identity` (fills absent ids from `mobileIdsOf`), `eas-project`, `eas-profiles`, `apple-bundle`,
`apple-app-record`, `google-project`, `firebase`, `analytics-link`, `sentry`, `signing`, `push`, `store-keys`,
`play-app`. Every external call goes through a port; `dryRun` reads only and writes nothing. It writes `runway.yaml`
(comments kept) and the Firebase config files. The FCM key it creates goes straight to EAS, its one reader, and is
never returned or stored elsewhere; a missing root-kit name comes back as a manual step with its
`pnpm secrets:put <NAME> --scope ci/production/store` command. `stackra mobile onboard` is the command; the runbook is `runbooks/mobile-onboarding`.

```ts
import { MemoryAppleDeveloperDriver, onboardMobile /* , … */ } from "@stackra/runway/node";

const result = await onboardMobile({
  repository: ".",
  app: "staff",
  dryRun: true,
  apple,
  play,
  expo,
  google,
  firebase,
  sentry,
});
result.steps.filter((step) => step.state === "manual");
```

## The local edge

`previewServe` (`./node`, `stackra preview serve --surface console [--api http://127.0.0.1:4000]`) serves one built web
surface on `127.0.0.1` as the edge Worker would. It writes the bundle's `release:` row and the shell's `shell:` row into
`LocalEdgeKvDriver`'s file (`.stackra/preview/edge-kv.json`) with every URL on its own origin, renders the page (import
map, startup record, modulepreload, stylesheets), serves the bundle and shell files under `/assets/`, and proxies `/api`
(or `--api-prefix`) to `--api`. Clients call the page's own origin, so pointing the API is a runtime flag, not a rebuild.
The testbed's console e2e runs on it (STA-1676).

## The brand step

`runBrandStep` (`./node`) runs `@stackra/brand-kit` (its `stackra-brand-kit` binary, on the CI job's PATH; runway takes
no dependency on the kit) once per web surface of the root runway (`ops` excluded, it has no shell) and once per
mobile app, each with the `BrandOutput` codes its kind needs (`BRAND_STEP_SETTINGS.outputs`) and its own folder under
`.stackra/brand` (`web/<surface>`, `mobile/<app>`). A scope-started white-label build passes `variant` (app, scope id,
and the scope's theme as a kit folder the job wrote) and gets one run of the app icon, adaptive icon and splash under
`.stackra/brand/scopes/<scope>/<app>`. `parentKitDir` passes a parent kit (the OS theme) as data; `check: true` runs
the kit's `--check` and writes nothing.

After a write, `committedBrandOutputs` reads each run's `asset-manifest.json` and asks `git ls-files` which listed file
(or manifest) is tracked; any hit fails the step with `RunwayInvalidError` (generated outputs are never committed,
ADR 0441 as amended, D17).

```ts
import { runBrandStep } from "@stackra/runway/node";

await runBrandStep({ repository: ".", parentKitDir: "../os/tools/brand-kit/figentra" });
await runBrandStep({
  repository: ".",
  variant: { app: "shopper", scope: "sc_42", kitDir: ".stackra/scope-kits/sc_42" },
});
```

## The store-screenshot capture job

`screenshotCaptureJob` (`./node`) defines the capture of one app's store screenshots from the real app on a simulator
with demo data, per locale (ADR 0441 as amended, D19): from `mobile.<app>.identity` (iOS bundle id and URL scheme) and
every `assets/store/<app>/<locale>/captions.json`, the ordered `xcrun simctl` commands that boot the simulator, install
the demo-data simulator build, and per locale launch in that language, open the demo link
(`{scheme}://demo?locale={locale}`), open each captioned screen (`{scheme}://store-screenshot/{screen}`) and save
`.stackra/screenshots/<app>/<locale>/<screen>.png`, the folder @stackra/brand-kit's store frames read.
`SCREENSHOT_CAPTURE_DEFAULTS` holds the runner label, simulator, folders, link templates and settle time; a request
overrides any of them. `runScreenshotCapture(job, repository)` runs exactly that list, on a Mac CI runner only (never a
developer's Mac). Not built: the CI workflow that schedules it (it needs a Mac runner), and the app's handling of the
two links (the mobile template line's).

## The smoke step after a preview deploy

`smokePreview` (`./node`) checks every target of a product after its preview deploy, and a failure blocks promotion
(STA-265, owner decision D6). From the root runway it lists the subjects: each web surface but `ops` at its canonical
host for the environment (the hosts `platformRows` writes), and each mobile app on each platform the request has a
build for. Each subject goes to the driver of its target, behind one port, `SmokeDriver` (`.`):

| Target  | Driver                  | Checks                                                                                                       |
| ------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| web     | `PlaywrightSmokeDriver` | the page loads below HTTP 400, the first screen renders text, no console or page error, no critical axe rule |
| mobile  | `MaestroSmokeDriver`    | the launch check below, on the iOS simulator or the Android emulator                                         |
| desktop | `ElectronSmokeDriver`   | nothing yet: a placeholder that fails as "not built" until a desktop target exists (ADR 0058)                |

Every result carries its evidence (`.stackra/smoke/web/<surface>.png`, the launch check's report folder). A subject
that fails, or whose target has no driver, makes the step throw `RunwaySmokeFailedError` with every result.
`@playwright/test` and `@axe-core/playwright` are optional peers (`catalog:e2e`), loaded only when the web driver runs.

## The production watch

The smoke step proves a preview before promotion; the production watch keeps checking what is live (STA-3695). It is
a read-only Playwright run against the live hosts, on a timer and after each deploy, and it fails on page errors,
first-party console errors, first-party 4xx and 5xx responses, broken images, horizontal overflow and empty headings.
Its specs use `@stackra/testing/e2e` (`prodWatchPreset`, `watchFaults`, `blockWrites`, `fileFindings`; that README
shows a whole member setup). A member app declares the watch in its root runway:

```yaml
observability:
  prodWatch:
    config: apps/e2e/playwright.prod.config.ts # the read-only Playwright config
    environments: [production] # the default
    everyMinutes: 15 # the default; 5 to 1440
    afterDeploy: true # the default
```

- `prodWatchPlan(root, environment)` (`.`) is the watch of one environment with the defaults filled in
  (`PROD_WATCH_DEFAULTS`), or `undefined` when that environment is not watched.
- After a deploy that verified, `stackra deploy <environment>` runs the watch once. The watch files its own
  faults (one issue per fault, a repeat comments on the open one) and never changes the deploy's exit code.
- `stackra prod-watch run --env production` runs it now. `stackra prod-watch units --env production --dir <checkout>`
  prints the systemd user service and timer (`prodWatchUnits`) that run it every `everyMinutes` under the vault
  (`infisical run --path=/ops`), and the cron line for a scheduled CI workflow on a host without systemd.

## The mobile launch check

`launchCheckJob` (`./node`) launches the real app before anyone can promote it (STA-265). For one app of the root
runway's `mobile` and one platform it defines the commands that install the Release simulator build (the `simulator`
EAS profile `easJsonOf` writes: a `.app` for the iOS simulator, an `.apk` for Android) and run each Maestro flow of the
template line checkout with the app's store id as `APP_ID` (`mobileIdsOf`), writing a JUnit report and the flow's
screenshots to `.stackra/launch-check/<app>/<platform>/`. iOS boots and shuts down the simulator on the capture job's
Mac runner; Android installs on the emulator the workflow started on a Linux runner with KVM (the pinned
`reactivecircus/android-emulator-runner` step). The default flow is os/mobile@3's `.maestro/launch.yaml`: cold launch,
the `stackra-launch-ready` marker within 60 seconds, no red screen or fatal error text. `LAUNCH_CHECK_DEFAULTS` holds
the runners, simulator, flows and folder; a request overrides any of them, and a capability adds its flow to `flows`.
`runLaunchCheck(job, repository)` runs exactly that list and fails at the first failing command, so the promote job
that `needs` it is blocked. It runs on a template line release and on a product's preview deploy when the app or its
line changed, never on every push (Maestro is pinned in the runner's `mise.toml`; macOS minutes are billed). On the
capture job's runner it runs before `runScreenshotCapture`, from the same build.

## The publish step

`publishProduct` (`./node`) publishes a product checkout's web surfaces to one environment (ADR 0436 decisions 4 and
10, app-shells 4.2 and 5.3). Runway writes these edge KV rows by hand until the OS edge projector exists
(app-shells 16.10), through the `EdgeKvWriter` port of `@stackra/app/contracts`; `WranglerEdgeKvDriver` is its
`wrangler kv key put|delete --remote` driver, configured with `EdgeKvConfig.namespaceId`.

1. When the root runway has `surfaces.ops`, the change needs a second reviewer: `checkOpsReview` counts the approvals
   besides the author's (`EDGE_PUBLISH_SETTINGS.opsReviewers`, app-shells 16.7).
2. Builds the platform rows (`platformRows`): a `host:<hostname>` row (product, surface, home region, status, realm,
   canonical host) for every `host` and `hosts` entry of every web surface, and the app-link files
   (`wellknown:<host>:apple-app-site-association`, `wellknown:<host>:assetlinks.json`) of every mobile app on its
   `identity.links` hosts. A host name is relative to `environments.<env>.domains.zone` (`console.bistro` →
   `console.bistro.figentra.com`, D9) unless it already ends in that zone or ends in `.` (a product's own domain,
   `bistro.example.`); every host of a surface names the canonical one (D2). The home region is the request's, else the
   environment's first. Apple team ids and Android certificate fingerprints are request data (`appLinks`).
3. Reads each bundle surface's one built bundle (`<bundleDir>/<surface>/<version>/bundle.manifest.json`, written by
   `stackra.bundleConfig`), and the `ops` bundle when the product sets `surfaces.ops.contributes` (`buildProduct`
   writes its declarative `ops.contributions.json` and a manifest that targets `ops@1`), and refuses one whose
   `targets` is not a shell line the edge serves (`served`).
4. With every check passed, uploads each bundle to the asset store (`wrangler r2 object put`, under
   `<product>/<surface>/<version>/`, immutable), writes the platform rows, then per surface the `canary:` row (the
   release, the internal and demo `canaryScopes` and its start, D6), or the `release:` row on a `firstRelease`.

A refused publish uploads and writes nothing. `promoteCanary` judges a canary on a schedule with `canaryVerdict`: it
promotes only after `canary.windowHours` and `canary.minRequests` with the error rate at or under
`canary.maxErrorRate` (a timer alone never promotes, app-shells 16.4), rolls back once the minimum is served over the
threshold, and holds otherwise. A release promotion writes `release:` and then removes `canary:`; a rollback removes
`canary:`. `publishShell` puts a new shell release on the canary list of `shell:<surface>:<line>` (the current release
plus `canary`, app-shells 16.3), and `promoteCanary` with a shell promotion writes the canary or the current release
back alone. `checkShellCompatibility` is the gate the OS release runs first (app-shells 15.7): in every product
checkout it runs the `compatibility` build with the next shell's import map, then refuses a bundle whose target the
edge will not serve or whose imports the next map does not resolve, listing every break at once. Every threshold,
window, folder, command and header is in `EDGE_PUBLISH_SETTINGS`.

### A pull request's preview

`publishProduct` with `pullRequest: <n>` and `environment: "preview"` (the product command's `--env preview --pr <n>`,
or `STACKRA_PULL_REQUEST`) publishes that pull request's preview instead (ADR 0289 decision 7 and its 2026-11-01 note,
STA-1907). Only the console bundle is uploaded (its asset keys carry the commit, so pull requests never overwrite each
other). It writes two rows, both with a 7-day expiry (`PULL_REQUEST_PREVIEW_SETTINGS.ttlSeconds`, wrangler's `--ttl`),
so a preview nobody pushes to cleans itself up:

| Row                                | Holds                                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| `host:<product>-pr-<n>.<zone>`      | an `EdgeHostRow` (product, surface `console`, region, status, realm, canonical) plus `pullRequest` |
| `release:<product>:console:pr-<n>` | the console's `EdgeRelease`, written directly: a preview has no canary                             |

The answer's `host` is `<product>-pr-<n>.<zone>` (`pullRequestPreviewHost(product, n, zone)`), where the zone is the root runway's `environments.preview.domains.pullRequestZone` (a publish without it is refused): the product is in the label because every product repository numbers its pull requests from 1, and the publish refuses a host row another product already holds (ADR 0289's 2026-11-09 note). No app-link file and no ops review run,
and the shared `preview` environment's rows are untouched. The router Worker that serves the host (`/api/*` to the
Encore Cloud preview, the console at `/`) is not built here; the asset-store objects are not expired (a bucket
lifecycle rule is infrastructure's).

Not built here: the registry manifest publish (ADR 0109) and the registry's own release refusal, the landing seed
import, removing rows of hosts a runway no longer lists, the metrics query that fills a `CanarySample`, and the CI
workflows that call these functions.

## Dev lanes and the repository index

`environments.dev.lanes.repos` is the one repository index table (`os: 0, commerce: 1, …, academy: 7`; no two
repositories share an index) and `lanes.worktrees` the lanes per repository (default 10): lane = index × worktrees +
worktree, and every dev port moves by lane × `portStep`. `checkPorts(root, members)` walks every lane of the table over
the root's dev infra ports (gateway, Encore dashboard, Postgres, otel UI, …; a block with `perLane: false` is one
shared port) and each member's dev ports (service, web, docs, dev console, Electron, Metro), and reports each
`duplicate_port` with both owners and each `port_out_of_range`:

```ts
checkPorts(root, { console: consoleRunway }); // [] when every effective port has one owner
```

## The dev compose

`environments.dev.infra` names what `stackra dev` runs beside the code. `gateway` and `postgres` are the engine's own
(`stackra dev` starts them). Every other block is one container of the dev compose: `devComposeOf(input)` plans it from
the block's `kind` (the block name when absent, `DEV_INFRA_KINDS`) or, for any other image, its own `containerPorts`.
Each port is the host port, written in the runway so `checkPorts` sees it, moved by lane × `portStep` unless
`perLane: false`; every container is published on 127.0.0.1 only and runs without a credential.

| Kind        | Ports                             | A member's run gets                                                                    |
| ----------- | --------------------------------- | -------------------------------------------------------------------------------------- |
| `valkey`    | `port` (6379)                     | `CACHE_`, `LOCKING_`, `QUEUE_BROKER_`, `REALTIME_` and `ACTIONS_VALKEY_URL`            |
| `seaweedfs` | `port` (8333); `buckets` made     | `AWS_ENDPOINT_URL_S3`, for the `s3` disk; a placeholder key pair only without an AWS credential |
| `mailpit`   | `smtpPort` (1025), `uiPort` (8025) | `SMTP_HOST`, `SMTP_PORT`; the inbox at the `uiPort`                                   |
| `clamav`    | `port` (3310); one for every lane | nothing: `MediaConfig.clamav` already reads 127.0.0.1:3310                             |
| `otel-lgtm` | `grpcPort`, `httpPort`, `uiPort`  | `OTEL_EXPORTER_OTLP_ENDPOINT`                                                          |

```yaml
environments:
  dev:
    infra:
      valkey: { image: "valkey/valkey:8.1@sha256:…", port: 6379 }
      seaweedfs: { image: "chrislusf/seaweedfs:4.45@sha256:…", port: 8333, buckets: [acme-files] }
      mailpit: { image: "axllent/mailpit:v1.31.6@sha256:…", smtpPort: 1025, uiPort: 8025 }
      clamav: { image: "clamav/clamav:1.5.3@sha256:…", port: 3310 }
      otel-lgtm: { image: "grafana/otel-lgtm:0.37.0@sha256:…", grpcPort: 4317, httpPort: 4318, uiPort: 3000, when: opt-in }
```

A missing image or port, an unknown kind, a bad bucket name or two blocks that give one variable is a `DevInfraIssue`,
and nothing is planned; an image without a digest is a warning. Object storage is SeaweedFS because MinIO publishes no
community image any more. It has no identity configured, so it takes any signature: a developer's own AWS credential
(a profile, SSO) signs for it, and its placeholder key pair is returned apart as `fallbackCredentials`, never in `env`,
so a global `AWS_ACCESS_KEY_ID` never shadows that credential for the run's other AWS clients. `writeDevFacts` writes the gateway's and each container's address into the dev facts, so a
`from-port: valkey` var resolves.

## Regions and clouds

The root runway names every data region once, with the cloud and cloud region that serve it, and each environment
lists the regions it deploys to, in release order (ADR 0354 decision 4). Which cloud serves which region is data here,
never a choice in code.

```yaml
providers:
  aws: { accounts: { eu: "ref:aws/eu" } }
  gcp: { projects: { sa: "ref:gcp/sa" } }
regions:
  eu: { cloud: aws, location: eu-central-1, account: "ref:aws/eu" }
  sa: { cloud: gcp, location: me-central2, account: "ref:gcp/sa", jurisdiction: sa }
environments:
  production: { regions: [sa, eu] }
```

A region without a cloud or a location, or a cloud other than `aws` and `gcp`, fails the schema. `checkRegions` reports
a region whose cloud has no `providers` section (`cloud_unconfigured`) and an environment that names an undeclared
region (`unknown_region`); `regionsOf` resolves an environment's regions for the providers. Nothing here deploys.

### The cloud of an environment, KSA in-country and dedicated tenants

Each environment (and each dedicated deployment) names the cloud its foundation runs on and the account or project
that holds it, by key of `providers.aws.accounts` or `providers.gcp.projects` (ADR 0400). This replaces
`providers.gcp.environments`. A dedicated deployment ships the environment's services for one tenant, in its own
project, every time the environment is released.

```yaml
providers:
  gcp: { projects: { ksa: { id: "ref:gcp.ksa.id", number: "ref:gcp.ksa.number" }, firm: { … } } }
regions:
  ksa: { cloud: gcp, location: me-central2, account: "ref:gcp.ksa.id", jurisdiction: sa }
environments:
  production:
    cloud: { name: gcp, account: ksa }
    regions: [ksa]
    destinations: { services: encore-cloud, mobile: eas }
    encore: { branch: main, regions: { ksa: { branch: ksa } } }
    deploy: { on: promote }
    dedicated:
      firm: { tenant: tenant-1, cloud: { name: gcp, account: firm }, encore: { branch: firm } }
```

`checkRegions` also reports a `cloud` whose provider section is missing (`cloud_unconfigured`) or does not hold the
account (`unknown_account`).

### The self-hosted tools stack of each region

Each region an environment deploys to may run one shared tools stack (owner decision R3-5, ADR 0444): Documenso,
the OCR server, Nominatim and Photon on the region's OpenStreetMap extract, LibreTranslate and Chatwoot. Its block is
`providers.tools`, which the root schema already leaves open (a provider block needs no schema change); runway passes
it through and `@stackra/infra-tools` checks and plans it.

```yaml
providers:
  tools:
    environments: [staging, production] # the environments that run it, in each region they list
    extracts: # the OSM extract each region imports (gcc, egypt, eu, us, or one under sources)
      gcc: gcc
      eg: egypt
    network: # the VPC, private subnets and security groups (ids or ref:)
      gcc:
        vpcId: ref:network.gcc.vpc
        subnetIds: [ref:network.gcc.private-a, ref:network.gcc.private-b]
        securityGroupIds: [ref:network.gcc.tools]
    tools: # overrides of the catalogue defaults; enabled: false removes a tool
      ocr:
        image: ghcr.io/figentra/tools-ocr:1.0.0
      photon:
        image: ghcr.io/figentra/tools-photon:0.6.0
```

## The `runway` command

`runway` (root alias `pnpm runway`) runs on `@stackra/console` (ADR 0506 decision 8): `runway help <command>` prints
a command's help, `--json` gives its data in the `{ ok, data }` envelope, a usage error exits 2 and a failure 1.
Nothing here builds or deploys from a workstation: deploy, promote and rollback dispatch the caller workflows on
GitHub, where each run sits behind its environment's protection (and, in a private repository, the O1 owner gate).

| Command                                      | Does                                                                                                                                         | Exit                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `runway plan [env]`                          | What a deploy of `env` (default production) does, as JSON: each target, its caller workflows, the CI secret names, the synced names | 0                        |
| `runway deploy <target> [--dry-run]`         | From a clean checkout of the head of origin/main, dispatches each caller workflow of `targets.<target>`                                      | 0                        |
| `runway promote <sha> [--dry-run]`           | Dispatches every production caller that takes a `sha`, for a commit of origin/main; the record is `rollback to <sha>`                       | 0                        |
| `runway rollback <sha> [--dry-run]`          | The same for an earlier commit; refuses the head of origin/main (ADR 0352)                                                                   | 0; 2 on the head         |
| `runway status [env]`                        | What each GitHub environment runs, from GitHub's deployment records: commit, time, state                                                     | 0                        |
| `runway validate`                            | Every runway file against its schema, the root's placement, its destinations and target blocks against the drivers (O8), a product's staging and production `region` (any AWS or Google Cloud region id, a `regions` key or a preset), a region that resolves to nothing and a Google Cloud environment's project (ADR 0524, amended 2026-11-27), service `requires`, a `config` block that sets a runtime-only field such as the running environment (STA-2844); deprecated fields and an unused AWS account opt-in warn | 0; 1 with each finding   |
| `runway show [--resolved] [--member <m>] [--diff]` | A runway file with each value's source; `--resolved` applies the defaults and the hosting preset, `--diff` compares the root with the defaults. Read-only, names only | 0; 1 on a refused file |
| `runway drift [env]`                         | Each Cloudflare Worker's live settings against what runway.yaml renders (read-only, `CLOUDFLARE_API_TOKEN_READ`)                            | 0; 1 when a Worker drifted |
| `runway secrets sync <env> [--dry-run]` (alias `runway env sync`) | The member secrets of `env`, and the names each member's manifest declares (STA-2104), from the job's environment (the sops scope `products/<project>/<env>` that `.github/actions/secrets-decrypt` decrypted, ADR 0525) into the runtimes; a real sync runs only in a CI job its GitHub OIDC token proves. `--from-env` is accepted and ignored (deprecated) | 0                        |
| `runway secrets decrypt --scope <s> [--dir <d>] [--names A,B]` | One figentra/secrets scope (ADR 0525), decrypted with the job's own Cloud KMS identity from the ciphertext `.github/actions/secrets-decrypt` downloads, masked and exported into `GITHUB_ENV`; names only on output, and it refuses to run without `GITHUB_ENV` | 0; throws on a bad scope, a missing name or a refused key |
| `runway env check` | Every environment name (manifest `env` rows, member `secrets:`, the `names:` of a `secrets-decrypt` step) has a sops scope (`products/<project>/<dev\|staging\|production>`; a preview reads dev's); a raw read of an undeclared name warns. Names only, no login | 1 on an error |
| `runway env check --values --env <env>` | CI only: each declared name of `<env>`, read from the job's environment after `secrets-decrypt`, checked against its rules; prints names, the scope, pass or the broken rule and a SHA-256 prefix, never a value | 1 on an error |
| `runway evidence <env> --target <t> --sha <sha> [--member <m>] [--previous <record>]` | The approvals bot's evidence for one deploy job (ADR 0533): `rollout`, and `destructive` from gen's migration classes against the `runway-migrations` record of the environment's last successful deploy; writes `runway-evidence-<env>[-<m>].json` | 0; 2 on a bad option or record |
| `runway migrations:record <env> --target <t> --sha <sha> [--member <m>]` | After the deploy step succeeded: the `<member>:<id>` keys of the migrations it applied, `runway-migrations-<env>[-<m>].json`, the next evidence's `--previous` | 0; 2 on a bad option |
| `runway image:publish --image <registry>/<path> --base <image>@sha256:<d> --sha <sha> [--arch] [--key <kms>] [--signing-config <f>] [--trusted-root <f>] [--repository o/r] [--ref <ref>] [--out <d>]` | CI only (a deploy or release job, ADR 0168 decision 2): builds the generated Encore app as one image from its deploy commit, Trivy gate before the push, push, syft CycloneDX SBOM, cosign signature and SBOM attestation of the digest (keyless, or a KMS key with no transparency log), verify, and the record `runway-image-<name>.json` ([The image step](#the-image-step)); keyless, a job whose `GITHUB_REF` is not `--ref` (default `refs/heads/main`) is refused first | 0; 1 when a step refuses the image; 2 on a usage error |
| `runway image:verify <image>@sha256:<d> [--key <kms>] [--repository o/r] [--ref <ref>] [--identity <re>] [--trusted-root <f>]` | The check a deploy runs before it uses an image: the cosign signature and the CycloneDX attestation against the KMS key (log check skipped unless `--trusted-root`) or the keyless signer called from `--ref` (default `refs/heads/main`); a tag is refused | 0; 1 when refused |
| `runway env orphans <env> [--dir <d>]` | CI only: warns on each name in `<env>`'s sops scope (its ciphertext file names under `<d>`, default `.secrets`) that no code declares; decrypts nothing | 0 |
| `runway identity <plan\|apply> <env> [--rotate] [--token-days N] [--write]` | The identity provider's bootstrap of `<env>`'s instance ([Identity bootstrap](#identity-bootstrap)): the plan anywhere; with `apply`, CI only, the ZITADEL organisation, project, apps, admin token and events target, each issued value written into the vault by name | 0 |
| `runway principals <env> [--apply] [--rotate] [--key-days N] [--write]` | The `service_principal` resources of `<env>` ([Service principals](#service-principals)): the plan anywhere; with `--apply`, CI only, the ZITADEL accounts, each new key written as the caller's Worker secret, and each receiver's `identity.service_principals` rows (`--write` puts them in its runway.yaml) | 0 |
| `stackra runway compose export [--env <e>]` | The build folder `.stackra/build/app/` of every `services/` folder with a `package.json`, through gen's exporter (STA-3273). It replaces the whole folder, or writes nothing and names each refusal. The CLI adds it to `stackra runway`, since Runway never imports gen; the `runway` alias binary does not have it | 0; 1 on a refusal |
| `runway compose build [--env <e>]` | The app image for the Compose target (STA-3273). It is built from the build folder `.stackra/build/app/`, in three steps: a frozen `pnpm install` of its lockfile subset, run as the invoking user; the engine's build, from a read-only copy, pushed to a throwaway loopback registry that the host pulls from, with the engine checked by SHA-256 and its telemetry off (no container holds the Docker socket); then a multi-stage, non-root image with a `/healthz` check. The image is recorded in `.stackra/deploy/compose/<env>/image.json` | 0; 1 on a refusal |
| `runway compose render [--env <e>] [--image <ref>]` | Writes `compose.yaml` (every image pinned, each secret a `${NAME}`) and `roles.sql` (the least-privilege app and migration roles) in `.stackra/deploy/compose/<env>/`, then prints the secret names needed. An `--image` stays pinned until the next build. It refuses crons that never start the in-process scheduler | 0; 1 on a refusal |
| `runway compose secrets [--env <e>]` | Writes the environment's `secrets.env` (mode 0600, written whole) from the command's environment, for Runway's three database passwords and every name the service runways declare. It refuses reserved names and prints names only | 0; 1 on a missing or weak value |
| `runway compose smoke [--env <e>] [--image <ref>]` | Boots the image with no network, read-only and non-root. Without its variables it must refuse to start; with placeholders it must answer `/healthz` | 0; 1 on a failed check |
| `runway compose up [--env <e>] [--image <ref>]` | Checks the secrets file and the Postgres major (refusing an unnamed major, a change on existing data, or data with no record). Then it renders and smokes, and starts the services on this host in order: Postgres, the roles one-off, the queue, the migrations one-off, then `infra.app.replicas` app containers. It waits until every service is healthy (`/readyz`) and records the run in `deploys.jsonl` | 0; 1 on a failure |
| `runway compose down [--env <e>] [--volumes] [--images]` | Stops that environment's project only (it refuses a file that names another project). It removes the project's volumes, or its app and builder images, only when asked | 0 |
| `runway compose deploy <env> [--stack <k,…>] [--names \| --apply \| --rollback]` | Ships the Compose stacks of `targets.compose.stacks` (digest-pinned images, such as ZITADEL and its own Postgres) to their SSH hosts (STA-3856). With no switch or `--names` it prints names only. `--apply` reads each secret name from the vault, stores the revision on the host, runs `docker compose up --wait` and records it, or runs the previous revision again when the new one is not healthy. `--rollback` steps back one good revision. Each output a service writes (ZITADEL's first-instance token) is copied into the vault by name. A value reaches the host only on the SSH session's standard input | 0; 1 on a refusal or an unhealthy revision |

Approvals and "CI only" are proved by the job's GitHub OIDC token (`proveGithubJob`, audience `stackra-runway`), never
by a flag or `GITHUB_ACTIONS`; a deploy job needs `permissions: id-token: write`. A destination is one with a driver
(`encore-cloud`, `cloudflare-workers`, `cloudflare-wfp`, `static-site`, `fumadocs`, `eas` or the self-hosted `compose`); `validate` refuses any other
(owner decision O8, 2026-11-04) and warns about a planned one (`PLANNED_DESTINATIONS`, empty today).

`ComposeProviderDriver` is the `compose` provider (STA-3273). `stackra deploy --env <env>` and `stackra promote` run it
on the Docker host, from a checkout of the commit. Its apply exports the build folder (gen's exporter, which the CLI
passes in), builds the image and runs `compose up` with the commit, which `deploys.jsonl` records; its reference is
that up's time. `verify` needs the environment to run the commit and every replica of the probe owner to answer
`/healthz` and `/readyz` on its published port as gen's probe routes do. `rollback` runs the record's images again, and
`current` reads the commit of the last up. It refuses a target with a region or a dedicated deployment. A promotion
builds the commit again for the target environment, since the image holds the environment's address. `current` reads
this host's record only, so a promotion between environments on different hosts needs `--sha` (ADR 0179, amendment of
2026-12-06).
A Fumadocs docs app ships through `fumadocs` (which delegates to `static-site` under the hood, ADR 0514) or directly through `cloudflare-workers`. The self-hosted site is
`docs: cloudflare-workers`, with the docs app as a `targets.cloudflare-workers.members` entry of `kind: docs`.

## The image step

A self-hosted deploy (AWS ECS, Compose, on-prem) runs one image of the product's generated Encore app, made by
`publishImage` (`runway image:publish`) in a deploy or release job only ([ADR 0168](https://docs.stackra.figentra.com/adr/0168-runway-public-reusable-workflows-build-order-and-runway-yaml)
decision 2), through the reusable `runway-image.yml` workflow. In order, each step a refusal
(`RunwayImageRejectedError`, naming the step) that stops the rest ([ADR 0174](https://docs.stackra.figentra.com/adr/0174-supply-chain-images-signing-sbom-dependency-policy-and-rotation)
decisions 1 and 2):

1. **Build.** `encore build docker --skip-config --base <base> --arch <arch> <image>:<sha>-<arch>` in the deploy commit's tree
   (`encoreDeployTree`, the tree Encore Cloud builds), with the installed `node_modules` linked in. The base must be
   pinned by digest; no infra config is baked in, so one digest is promoted through every environment. The tag carries
   the architecture, so an arm64 run never moves the amd64 tag; no multi-arch index is built yet (STA-2907).
2. **Scan.** `trivy image` on the local image: a critical vulnerability with a released fix fails before anything is
   pushed.
3. **Push**, then the digest the registry answered: everything after it names `<image>@sha256:<digest>`, never a tag.
4. **SBOM.** `syft` writes `sbom-<name>.cdx.json` (CycloneDX JSON).
5. **Sign** and **attest**: `cosign sign` and `cosign attest --type cyclonedx` of the digest, keyless with the job's
   GitHub OIDC identity, or with a KMS key (`awskms://`, `gcpkms://`, `azurekms://`, `hashivault://`) for an
   air-gapped signer; a key file is refused. A KMS signature is signed with a Sigstore signing config that names no
   transparency log or timestamp authority (`IMAGE_SUPPLY_CHAIN_SETTINGS.kmsOffline`, written to a temporary folder),
   so it needs no Sigstore service and nothing reaches the public Rekor log, unless `signingConfig` names a private
   Sigstore. A keyless signature, by contrast, publishes the caller repository, its ref, the commit SHA, the workflow
   run URL and the repository's visibility to the public Rekor log; a private repository that must not disclose them
   signs with a KMS key or its own Sigstore.
6. **Verify** (`verifyImage`, also `runway image:verify`): `cosign verify` and `cosign verify-attestation`. Keyless, the
   certificate must name Runway's `runway-image.yml` called by a commit, a `runway-v<n>` tag or Stackra's main
   (`IMAGE_SUPPLY_CHAIN_SETTINGS.signerIdentity`), GitHub's issuer, the caller repository and the caller's ref
   (`callerRef`, default `refs/heads/main`): a workflow on another branch of the caller could call a copy of the
   workflow with the gate removed, so its signature is refused. With a KMS key the log check is skipped (no entry was
   written) unless `trustedRoot` names the private Sigstore that holds it.

The record `runway-image-<name>.json` (`runway.image/v1`: image, tag, digest, reference, source and deploy commits,
base, architecture, SBOM file, signing) and the SBOM are the workflow's `runway-image-<arch>` artifact; its
`reference` output is what the caller's deploy pins. A deploy job runs `stackra runway image:verify <reference>`
before it rolls the image out. The tools are pinned in the workflow (`mise exec`): Trivy 0.76.1, syft 1.57.0, cosign
3.1.4, encore 1.58.8.

## Deploy, promote and roll back

`deployTargets(root, environment)` lists every place a release lands: each kind of member in build order, in each
region in release order, then each dedicated tenant's services. A dedicated target carries
`dedicated: { key, scope }`, where `scope` is the id the runway's `tenant` field gives (ADR 0323). `deploy` applies and verifies each target through its
provider and stops at the first one that is down; `promote` ships what the source environment runs to an environment
with `deploy.on: promote`; `rollback` returns each target to its record from an earlier release (the caller reads the
records from the release log, ADR 0352 decision 7). Going back is the safe direction, so `rollback` does not stop at a
target that verifies down: it rolls every target back, then throws one `RunwayDeployFailedError` naming each that is.

```ts
import { buildConfig } from "@stackra/config";
import { promote, RunwayConfig } from "@stackra/runway";
import { EasProviderDriver, FumadocsProviderDriver, StaticSiteProviderDriver, readRunway } from "@stackra/runway/node";

const root = readRunway("runway.yaml", "root");
const config = buildConfig(RunwayConfig, { env: process.env });
const providers = [new EasProviderDriver(config), new FumadocsProviderDriver(config), new StaticSiteProviderDriver()];
const results = await promote(root, "staging", "production", providers); // one record per target
```

| Provider       | apply                                                                                                            | verify                                                                | rollback                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------- |
| `eas`          | `eas build --profile <channel>` or `eas update --channel` (`targets.eas`)                                        | build status, or the group                                            | republish the earlier group        |
| `fumadocs`     | `stackra build`, configured checks, then generated static-assets `wrangler.jsonc` deployed via `static-site`     | latest deployment message is the SHA                                  | refused: promote the last good SHA |
| `static-site`  | configured `build` and `checks`, then `wrangler deploy` (Workers static assets) or `wrangler pages deploy`       | latest deployment message / commit hash is the SHA                    | refused: promote the last good SHA |
| `cloudflare-workers` | per member: build, D1 migrations, `wrangler versions upload`, staged at 0%, smoked, then moved in its `rollout` steps with a smoke after each | the commit from `wrangler deployments list`, then the smoke against the recorded version | `wrangler rollback <recorded version>` |

The `cloudflare-workers` provider (`CloudflareWorkersProviderDriver`, `./node`) never smokes a version Cloudflare
would not route to. A version override (`Cloudflare-Workers-Version-Overrides`) is honoured only for a version in the
current deployment; any other request is routed as usual, to the version already serving. So the new version first
joins the deployment at 0% (`wrangler versions deploy <serving>@100 <new>@0`), is smoked there by override, and only
then takes traffic, in the member's `rollout` steps in production (10/50/100 by default) and at once elsewhere, with a
smoke after every step. Every smoke proves the version that answered (STA-2786): each answer's `x-stackra-version`
header must name the version under test (`versionProof: header`, the default), or, for a Worker whose answers are
static assets, its `GET /-/version` route must, read before and after the member's checks (`versionProof: route`).
Another version answering, or none named, fails the step (a route member's `/-/version` answering 404 is another
version); it is retried for a minute at most (`proofAttempts`). In the 0% smoke a non-2xx answer is retried for ten
minutes (a new domain's certificate); a promotion step's smoke gets `stepSmokeAttempts` (6) attempts per check and makes
none after `RUNWAY_DEPLOY_DEADLINE` (epoch seconds) less a minute, and no traffic moves unless the holds fit before it, so
a degraded step rolls back inside the job's timeout instead of being killed mid-split. A failed 0% smoke takes the
version out of the deployment again and moves no traffic; a failed later step puts the previous version back, and a
failed rollback is reported with the smoke failure and the split it may have left. A partial step's deployment message
is `<sha> (<percent>%)` and the rollback's `<sha> (rolled back to <version>)`: only the 100% step carries the bare SHA,
and `current` skips a failed attempt, so it always names the commit that serves. A member with no `smoke` entry is
refused before anything ships. `verify` proves the version its record names; a version uploaded before the proof names
none, so for it (a rollback to an older record) the answers must be 2xx and Cloudflare's own deployment
(`wrangler deployments status`) must show it at 100%. `WORKER_VERSION`, `WorkerVersionProof` and
`servedVersionProblem` (`.`) are the names and the check, for another smoke to apply the same proof.

Before anything ships, the provider looks each member's Worker up and resolves each of its Custom Domains in public DNS
(STA-3722). A Worker that does not exist yet cannot take a version upload, so its first deploy is `wrangler deploy` at
100%, which creates it and attaches its Custom Domains; that version is then smoked, and a failure is reported with
nothing to go back to. Every later deploy keeps the staged flow above. `wrangler versions upload` attaches no Custom
Domain, so a declared domain with no DNS record on a Worker that exists is attached through the Workers custom-domain
API (`PUT /accounts/<id>/workers/domains`), which creates its proxied record (STA-3856). The line naming the domain is
printed before the attach, and nothing is attached when another member is refused. Without `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN` the domain is refused before the upload, naming the domain the owner attaches. A Custom Domain
that is a CNAME to another host is refused on every deploy: wrangler, run without a terminal, would replace that record
without asking, and Runway did not create it. When a member declares Custom Domains, every smoke URL must be on one of
them. Runway never writes a Worker host's record directly; Cloudflare makes it when the domain is attached.

A Worker deploy is never silent (STA-2860). The provider prints one line per phase to its `log` (standard error by
default), each starting `runway: <member>:`: the build, each D1 migration, the upload, the version id, the 0% stage, each
smoke attempt with its answer, each rollout step with its percentage, each hold with its length and end time, the
rollback after a failed step and its result, and the lines of `verify` and `rollback`. Each command's own output
(wrangler's, turbo's) streams to the same log line by line while it runs, prefixed `  | `. Every line, and the message of
a failed command, has each secret value masked as `***`: the member's declared secrets, its smoke bearers and
`CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_API_TOKEN_READ`. `runProgram` streams only when given `onLine`
(`CommandRunner`'s optional option), and hands the line over raw: the caller masks it.

```text
runway: registry: upload a version (wrangler versions upload)
  | Uploaded stackra-registry (4.12 sec)
runway: registry: version 0d9c…e1 uploaded
runway: registry: stage 0d9c…e1 at 0% beside 7a41…02 at 100% for its smoke
runway: registry: smoke https://npm.stackra.figentra.com/-/ping attempt 1/60: ok
runway: registry: rollout step 1/3: 0d9c…e1 at 10%, 7a41…02 at 90%
runway: registry: hold 10% for 5 min (until 2026-11-26T12:05:00.000Z)
```

```yaml
targets:
  cloudflare-workers:
    members:
      registry: # a script on every path: x-stackra-version on every answer
        path: workers/registry
        preset: api
        smoke: [{ url: https://npm.example.com/-/ping }]
      docs: # static assets, plus a script that answers GET /-/version only
        path: apps/docs
        kind: docs
        smoke: [{ url: https://docs.example.com/ }]
        versionProof: route
```

### A generated service on Workers (ADR 0542)

A member with a `service` block is a generated Stackra service, not a hand-written Worker. It ships under `services`
(its default kind), keeps no `wrangler.jsonc`, and its whole config is rendered at deploy:
`renderWorkerServiceConfig` puts the bindings of `renderWorkerBindings` (from gen's facts, checked with the strict
`WORKER_BUILD_FACTS_SCHEMA`, and the `service` block, ids read from the job environment by env var name) beside the
operational settings of `renderWranglerConfig`, into `.stackra/worker/wrangler.deploy.json`, removed after the upload.
`workerServiceSteps` plans what runs before the upload: `stackra runway workers:export` (gen, injected by the CLI as
the provider's `exportWorker`, because Runway never imports gen) and `stackra db migrate` over the direct database URL
(`service.migrationsUrl`, passed as `DATABASE_DIRECT_URL` for that one command; a failed migration stops the deploy).
Wrangler commands name the Worker (`--name`, `service.name`, `{member}-{environment}` by default), the smoke defaults
to the service's `/healthz` and `/readyz` on each Custom Domain, and `wrangler triggers deploy` moves the Cron Triggers
and queue consumers once the version serves. Before ordering Durable Object migrations the provider reads the live
classes and migration tag (read-only, `CLOUDFLARE_API_TOKEN_READ`); `durableObjectMigrationsOf` keeps the staged
rollout when every class is live and sends a new class out at 100%. A hand-written member whose last migration tag is
already live keeps its staged rollout too. `secretSyncPlan` gives a service whose environment ships to
`cloudflare-workers` the writer `cloudflare-workers`, `deployEvidence` judges its `destructive` from its Postgres
migrations (`SERVICE_TARGETS` includes `cloudflare-workers`), and the hosting preset `cloudflare` sends services and web
apps there. The guide is [Cloudflare Workers](../../../apps/docs/src/docs/build/cloudflare-workers.mdx).

```yaml
targets:
  cloudflare-workers:
    compatibilityDate: "2026-10-06"
    members:
      example:
        path: services/example
        customDomains: [api.acme.example.com]
        service:
          hyperdrive: { id: EXAMPLE_HYPERDRIVE_ID }
          queues: { perQueue: { events: { maxRetries: 10 } } }
```

A store build cannot be rolled back; the EAS provider refuses it. The `mintlify` provider (STA-1316, ADR 0002 amendment
of 2026-10-27) publishes the site gen assembles in a docs app's `.stackra/site/`: the Mintlify GitHub app builds the
deploy branch, and only CI writes that branch, after the checks. Plans only for now: nothing applies it until the root
runway names `targets.mintlify.branch` and the owner points the GitHub app at that branch. Helm and Zarf output for on-prem waits for the first
prospect (ADR 0400).

One apply runs per environment at a time (ADR 0435): wrap a deploy, promotion, rollback or settings promotion in
`withDeployLock`, which holds `runway:deploy:<project>:<environment>` through your `@stackra/locking` `Locks` and
throws `RunwayLockedError` at once when another apply holds it.

```ts
await withDeployLock(root, "production", locks, () =>
  promote(root, "staging", "production", providers),
);
```

## DNS of the hosts Runway provisions

Runway creates, updates and removes the DNS records of the hosts it provisions on Cloudflare zones (owner ruling of
9 Dec 2026, STA-3856). Zone settings stay out of scope: MX, SPF, DKIM, CAA, DNSSEC, the zone itself, and every record
Runway did not create. A Worker's host is attached as a Custom Domain (above). A host behind a remotely managed
Cloudflare Tunnel, such as a compose service on the ops box, is declared under `providers.cloudflare.tunnels` in the
root runway:

```yaml
providers:
  cloudflare:
    accountId: d861f9ac9df28b7f0b1298cc0c89bc9d
    zones:
      figentra.com: c096e36a7cf9d69ff21a812025c9ad6a
    tunnels:
      ops-figentra:
        id: 61de042f-686a-45b6-a33d-eff2722803ab
        hostnames:
          - hostname: id.staging.figentra.com
            service: http://zitadel:8080
            environments: [staging]
            originRequest:
              http2Origin: true
```

For each hostname of an environment, `runway dns apply <environment>` keeps two things: a proxied CNAME
`<hostname>` -> `<tunnel id>.cfargotunnel.com` whose comment carries the mark `managed-by: runway <project>/<env>`, and
an ingress rule in the tunnel's remote configuration, inserted before the catch-all (`http_status:404`). It reads the
configuration, adds or replaces only its own hostnames' rules, and writes the rest back as it was. `runway dns plan`
prints each record and rule first, labelled `create`, `adopt`, `update`, `delete`, `refuse` or `keep`:

```text
adopt  record  CNAME id.staging.figentra.com → 61de042f-686a-45b6-a33d-eff2722803ab.cfargotunnel.com (proxied): identical record made outside Runway; Runway marks it "managed-by: runway figentra/staging" and changes nothing else
create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, before the catch-all http_status:404
dns staging: 1 create, 1 adopt
```

The mark is the ownership rule. Runway updates or deletes only a record that carries its mark for the same project and
environment. An unmarked record identical in type, content and proxying (one made by hand) is adopted: Runway writes
the mark into its comment, after any note already there, and changes nothing else. Any other record at the hostname is
refused, with its rule, and `apply` stops before any write while a line is refused. A hostname removed from the runway
loses its marked record and its rule. `runway dns drift` exits 1 when Cloudflare differs, `runway dns status` gives one
row per hostname, `runway plan` lists each hostname's record and rule, and a production apply needs
`--confirm <project>-production`. Reads use `CLOUDFLARE_API_TOKEN_READ` when it is set, writes use
`CLOUDFLARE_API_TOKEN`, and the account is `providers.cloudflare.accountId` or `CLOUDFLARE_ACCOUNT_ID`. `runDns` (`./node`)
is the same run for the DNS stage of `runway up`.

## Preview databases

Each pull request's preview gets its own database, set in the root runway's preview `shared.database`. By default
(`from: seed-pack`) it is a fresh database: the deploy migrates it, then the job runs `previewSeedStep`, which is
`stackra seed-pack <product> --profile demo --env preview`. With `from: branch` it is a copy-on-write Neon branch
`preview-<git branch>` of `parent` (ADR 0238 decision 1 allows Neon): before the deploy the job calls
`NeonPreviewDatabaseDriver.create` and writes `connectionString` into the preview's database secret, and when the pull
request closes it calls `remove`. Both are idempotent. The Neon API key is `neonctl`'s own login (`NEON_API_KEY`).

```yaml
environments:
  preview:
    ttl: 7d
    shared:
      database:
        from: branch # or seed-pack (default)
        profile: demo # the seed-pack profile: minimal, demo or test
        branch: { provider: neon, project: acme-db, parent: main }
```

```ts
const database = previewDatabaseOf(root, process.env.GITHUB_HEAD_REF ?? "");
if (database.from === "branch") await neon.create(database);
const seed = previewSeedStep(database, "commerce"); // after the deploy; null for a branch
```

Not here: the preview deploy workflow that calls these, and rollback-on-preview (`stackra db rollback`, ADR 0159) is
the CLI's.

## Event fan-out between services

Integration events cross services on the broker, never by a topology setting. Gen writes each publishing service's
topics (`.stackra/encore/<member>/events.ts`, one per `<module>.<name>.v<n>` wire name) and, for a service with a relay
listener (the webhooks service), one subscription per integration topic of the product
(`.stackra/encore/<member>/relay.ts`), so every service's events reach the relay's inbox without a producer listing it.

```text
orders   -- orders.order.paid.v1 -------+
billing  -- billing.invoice.issued.v2 --+--> webhooks relay.ts --> InboxService --> relay listener
webhooks -- its own events -------------+
```

The topology does not change this: grouped, isolated or monolith, the same topics and subscriptions exist, and a
service in another group or region still subscribes through Encore Pub/Sub. Which `EventPublisher` driver publishes
(`inbox` in process, `broker` across services) is runtime configuration; the topics cost nothing while the in-process
driver runs. A new publishing service is subscribed on the relay service's next `stackra gen`.

## Runway facts

The readers answer from resolved facts, never from the YAML. `stackra dev` writes them for every member as
`.stackra/dev/ports.json` at the repository root (lane offsets applied); the readers find the file by walking up from
the working directory. A bundle built with `define: definesFor(member, environment)` carries its member's facts as
`__STACKRA_RUNWAY__`, which wins over any file, so a packaged Electron app reads its feed without touching disk.

```ts
// .stackra/vite.config.ts (generated)
server: devServer("console"),
define: definesFor("console", process.env.STACKRA_ENVIRONMENT ?? "dev"),

// .stackra/entry/electron.ts (generated)
const dev = electron.isPackaged ? null : devPorts("console");
updateFeed("console"); // <feed.publicOrigin>/<release.desktop.feedPath>/<channel>/
```

`definesFor` inlines only `VITE_`, `EXPO_PUBLIC_` and `RENDERER_VITE_` vars. A `ref:` or `${pr}` value is read from
the build environment under the same name (runway syncs it there) and fails the build when unset; `from-port` and
`from-member` resolve from the dev facts, in dev only.

## Changing a schema

The canonical schemas are `tools/schemas/runway-<kind>.schema.json` at the repository root (the static Worker serves
them, ADR 0284). `schema/<kind>.json` is a byte copy of each, and `pnpm validate` fails until you `cp` the canonical
file over it. The zod in `src/core/constants/` must accept and refuse the same documents (plus the cross-field rules
JSON Schema cannot state), and the `runwayJsonSchema` test compares its derivation with the shipped file once both are
normalised, so a canonical change lands with the matching zod change. ADR 0400 keeps `tools/schemas` the source of
truth and the package copy the byte copy.
