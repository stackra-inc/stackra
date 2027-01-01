# @stackra/infra-cloudflare

## 0.39.0

### Patch Changes

- Updated dependencies [eb5fe8b]
  - @stackra/runway@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [9e9d8eb]
- Updated dependencies [7b479cf]
  - @stackra/runway@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/runway@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Patch Changes

- f1891ab: `workerServiceResources` lists each environment's own Secrets Store names (STA-3796).
  
  - Each name is resolved with `@stackra/runway`'s `secretsStoreNamesOf`: an `environments.<env>` override first, then
    `{environment}` replaced. So `storeSecrets` holds the names the deploy binds, never an unresolved template.
  - A name that does not resolve for the environment is refused with a `RunwayInvalidError` naming the setting.
- be4b2f7: The turbo cache example in `turboCache()` now names `turbo.figentra.com`, the shared main address of the Turborepo remote cache for every Figentra product (STA-3828). Core's own turbo settings (`TURBO_API`, kept with the team `stackra` in the `ci/build/turbo` scope), its uptime monitors and every `# yaml-language-server: $schema=` editor link now name `turbo.figentra.com` and `static.figentra.com`. The old hosts `turbo.stackra.figentra.com` and `static.stackra.figentra.com` stay attached to the same Workers as full aliases, never redirects: the static Worker accepts a schema `$id` on either host (`STATIC_HOSTS`) and serves every path on both, so published schemas already pinned to `static.stackra.figentra.com` keep resolving, and an existing schema's `$id` is not rewritten.
  
  The `@stackra/infra-observability` README example and its core monitoring test now name `turbo.figentra.com` and `static.figentra.com` for the turbo cache and static monitors.
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [dac959f]
- Updated dependencies [c9b8037]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [79db420]
- Updated dependencies [11ecbb1]
- Updated dependencies [7345f08]
- Updated dependencies [d855108]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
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
- Updated dependencies [f4efc7c]
- Updated dependencies [74087a7]
- Updated dependencies [e8d4e36]
- Updated dependencies [daf2fba]
- Updated dependencies [256d144]
- Updated dependencies [fd69880]
- Updated dependencies [4157792]
- Updated dependencies [f18c259]
- Updated dependencies [f30737a]
  - @stackra/runway@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/runway@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [fe51682]
- Updated dependencies [b9a59f8]
  - @stackra/runway@0.36.0
  - @stackra/config@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- ad89035: Ship the custom-hostname lifecycle (Cloudflare for SaaS) in `@stackra/tenancy` (STA-3549). `.` adds the
  `CustomHostnames` port with `CloudflareCustomHostnamesDriver` (fetch only, so it runs on Node and Workers) and
  `MemoryCustomHostnamesDriver`, `CustomHostnamesConfig` (`tenancy.custom_hostnames`: the driver, the SaaS zone, the
  `TENANCY_CLOUDFLARE_API_TOKEN` secret, the TLS floor and the timeout), the `CustomHostname` and `DnsTxtRecord` types with the `TlsVersion` and `DnsTxtRecordPurpose` enums, and
  the `CustomHostnameInvalidError`, `CustomHostnameTakenError` and `CustomHostnamesUnavailableError` refusals. `./node`
  adds `PollCustomHostnameQuery` (`tenancy.custom_hostname.poll@1`), which answers a hostname's state and the TXT records
  still to add, only in its own tenant. The pure helpers `customHostnameRequest`, `customHostnameState` and
  `CustomHostnameState` move from `@stackra/infra-cloudflare` to `@stackra/tenancy`: import them from
  `@stackra/tenancy` instead. `customHostnameRequest` now refuses malformed input with `CustomHostnameInvalidError`
  (field errors by name) instead of `CloudflareConfigInvalidError`. In `@stackra/infra-cloudflare`, `accessGate` and
  `workerAccess` now declare their Access applications through one internal `selfHostedAccessApplication` helper; the
  declared resources are unchanged.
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
- Updated dependencies [16e6993]
- Updated dependencies [7ebd2cf]
- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [a3bb49a]
- Updated dependencies [901e269]
- Updated dependencies [4e996d1]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [35891b9]
  - @stackra/runway@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Patch Changes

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
- Updated dependencies [8ca387c]
- Updated dependencies [5ef9f71]
- Updated dependencies [422f765]
- Updated dependencies [c344c82]
- Updated dependencies [5ef9f71]
- Updated dependencies [1283d52]
- Updated dependencies [b30777a]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [760afd7]
- Updated dependencies [8a465a8]
- Updated dependencies [f79b3f6]
- Updated dependencies [bb80513]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [3b2742a]
- Updated dependencies [3d99f09]
- Updated dependencies [b052b6b]
- Updated dependencies [69526c3]
- Updated dependencies [eabcd6e]
- Updated dependencies [b51486a]
- Updated dependencies [19a4f6c]
- Updated dependencies [1893cce]
- Updated dependencies [c4a19e8]
  - @stackra/runway@0.34.0
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
  - @stackra/runway@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [0f7448f]
- Updated dependencies [c7144a0]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/runway@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/runway@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [5585893]
- Updated dependencies [ebfd942]
- Updated dependencies [670f75c]
  - @stackra/runway@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [0765ecc]
- Updated dependencies [f4df473]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/runway@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/runway@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/runway@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/runway@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/runway@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/runway@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/runway@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/runway@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/runway@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [2974e54]
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/runway@0.21.0
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [671c9fd]
- Updated dependencies [3b48b0f]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/runway@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- e105174: The infrastructure and developer packages describe sops and figentra/secrets instead of Infisical (ADR 0525).
  
  - `@stackra/infra-aws-runtime`: the RDS Proxy login secret's description names the vault, not Infisical, so the next
    apply updates that description in place. The docs name the vault and runway's secrets sync.
  - `@stackra/infra-tools`: the tools-stack secrets sync is the vault's (`secretsSync` keeps its shape: `source`,
    `principal`, `externalId`); the missing external id error names the secrets sync.
  - `@stackra/infra-github`, `@stackra/infra-cloudflare`, `@stackra/infra-identity`, `@stackra/infra-observability`,
    `@stackra/runway`, `@stackra/mcp`, `@stackra/cli`, `@stackra/fiscal`, `@stackra/licensing`: docs and comments only.
    `githubPlan` still turns `providers.infisical` into the `INFISICAL_*` CI variables until plan phase P6.
- Updated dependencies [58e3066]
- Updated dependencies [2933e48]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [e105174]
- Updated dependencies [c239773]
- Updated dependencies [414586e]
- Updated dependencies [7a83de3]
- Updated dependencies [1f33c82]
  - @stackra/contracts@0.19.0
  - @stackra/runway@0.19.0
  - @stackra/config@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [baee3a3]
  - @stackra/runway@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [15cd10c]
- Updated dependencies [dbf1c33]
  - @stackra/runway@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- Updated dependencies [2da4d9d]
  - @stackra/runway@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/runway@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- Updated dependencies [4c6bf13]
  - @stackra/runway@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [89d4633]
- Updated dependencies [08be546]
- Updated dependencies [5bf8ad3]
  - @stackra/runway@0.16.0
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/runway@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [fda1d53]
  - @stackra/runway@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- Updated dependencies [3ccf74a]
- Updated dependencies [64e4840]
  - @stackra/runway@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/runway@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [857a7fb]
  - @stackra/runway@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [54e05c6]
  - @stackra/runway@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [dc4b3f0]
- Updated dependencies [5d10209]
- Updated dependencies [6e61084]
  - @stackra/runway@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [e36505c]
  - @stackra/runway@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/runway@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [46951df]
  - @stackra/runway@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Minor Changes

- 0d65e3f: A root runway's `providers.cloudflare.zones.<zone>` takes the zone policy (ADR 0519, STA-1993): besides a plain id it
  takes `{ id, owner, plan, policy }`, closed, where `policy` is `baseline` or `strict` (Pro only), only the `owner` sets
  it, and an owner states its `plan`. `checkZoneOwners(runways)` reports a zone two root runways own. `zoneEdge` takes a
  `policy` and adds SSL Full (strict), TLS 1.3, Automatic HTTPS Rewrites, HSTS, DNSSEC and CAA records for Cloudflare's
  CAs; `strict` also turns bot protection on and throws on the Free plan. `cloudflareCoreStack` passes the zone's plan and
  policy through. A zone without a policy keeps today's settings. The DS record at the registrar stays the owner's.

### Patch Changes

- Updated dependencies [a15cacf]
- Updated dependencies [4c0eead]
- Updated dependencies [4749967]
- Updated dependencies [f511762]
- Updated dependencies [e57b9a1]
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
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- 5030040: The runway host map now generates the edge Worker's routes (`surfaceHosts`, `edgeRoutes`): one `<host>/*` per surface host under a runway zone, beside the stack's own patterns. A bare `*/*` route is refused unless the zone lists `exclusions`, which become script-less routes. The CLI's runway ship probes every host of the map after a product publish and fails when one does not serve TLS.
- 30b2f24: `workerAccess` puts Cloudflare Access in front of the `internal-tool` Worker members: one application over each
  member's custom domains and one over its Version URLs (`*-<worker>.<subdomain>.workers.dev`), open to the GitHub
  organisation. The core stack takes them from a new `internalTools` config, which needs `access` (ADR 0519 decision 4,
  STA-1994).

### Patch Changes

- Updated dependencies [2aeaec8]
- Updated dependencies [5030040]
- Updated dependencies [e80a99b]
- Updated dependencies [93bb1e7]
- Updated dependencies [b0d6fcc]
- Updated dependencies [2e43c48]
- Updated dependencies [2e43c48]
- Updated dependencies [ca1614e]
- Updated dependencies [f9c825d]
- Updated dependencies [bd3f314]
  - @stackra/runway@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
- Updated dependencies [02c47c3]
- Updated dependencies [67e7e8f]
  - @stackra/container@0.8.0
  - @stackra/runway@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/runway@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/runway@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/runway@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [67dac91]
- Updated dependencies [0183006]
- Updated dependencies [a736fb5]
- Updated dependencies [b74c373]
- Updated dependencies [2ed03e2]
  - @stackra/runway@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/runway@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [f7321ea]
  - @stackra/runway@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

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
- Updated dependencies [1a09488]
- Updated dependencies [d065062]
- Updated dependencies [d63eb09]
- Updated dependencies [2e94f1e]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/runway@0.4.0
  - @stackra/config@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [ae08e09]
- Updated dependencies [4ed7315]
- Updated dependencies [d53babc]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/runway@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
- Updated dependencies [3e4c408]
- Updated dependencies [a4b8844]
- Updated dependencies [d37c08f]
  - @stackra/contracts@0.2.0
  - @stackra/runway@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 58d9f32: Add `@stackra/infra-cloudflare`, the Cloudflare half of the core Pulumi stack (ADR 0171): `cloudflareCoreStack` and its
  parts declare the zones the root runway names (imported and protected) with their records, Worker custom domains and
  Cloudflare for SaaS fallback origin, the runway edge per plan (TLS, the managed WAF, bots, the per-IP rate limit and the
  API cache bypass), a named dev tunnel per machine, Access in front of the dev zone and the operator surfaces, and the R2
  buckets with the Turborepo cache's 7-day expiry; `.` checks the runway `edge` block and the stack config and plans the
  tunnel ingress and the rate-limit windows.
- 9b739b6: Add `registryWorker` to `./node` (ADR 0453): the Stackra registry Worker's protected R2 bucket and D1 database, its KV
  cache namespace and the `npm.stackra.figentra.com` Worker Custom Domain, with an optional import id to adopt the
  domain from the npflared Worker.
- 23b68af: Add the storefront edge (ADR 0402): `parseStorefront` for a tenant's campaign settings, a waiting room and event per
  campaign toggled by its `enabled` setting (`storefrontEdge`), per-shopper limits on hot items (`shopperLimitRules`)
  in the zone's rate-limit entry point, the `storefront` input of `cloudflareCoreStack`, and the
  `CloudflareHealthIndicatorDriver`.
- 1a4efc2: Provision the shared cache on GCP and Cloudflare. `gcpRuntimeConfig` reads `shared.cache` (`engine: valkey`, node
  type, shards, replicas, eviction, `auth`, `subnet`) and `gcpRuntime` creates a Memorystore for Valkey instance on the
  deployment's VPC over Private Service Connect, encrypted in transit, with IAM sign-in unless `auth: none`, and the
  VPC's `gcp-memorystore` connection policy when `subnet` is named; it exports `cacheInstance` and `cacheEndpoint`.
  `GcpRuntimeConfig` gains `cache` and `GcpRuntimeOutputs` gains `cacheInstance` and `cacheEndpoint`. In
  `@stackra/infra-cloudflare`, `workersCacheNamespaces(root)` names the Workers KV namespace of each environment whose
  default cache driver is `workers`, and `cloudflareCoreStack` declares them and returns them as `caches`.
- eb2628a: Add the login directory Worker's Cloudflare side (ADR 0451, STA-752): `loginDirectoryHandler` (identifier to regions by
  keyed hash over KV), `loginDirectoryKvRequest` (a region's KV bulk put and delete) and the `LoginDirectoryKv` and
  `LoginDirectoryOptions` types in `.`; `loginDirectoryWorker` (global KV namespace and routes) in `./node`.

### Patch Changes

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
- a3d23d9: Rule-gap B-7 (stackra-234): `typescript/explicit-module-boundary-types` at error for packages; apps, workers, tools,
  build scripts, tests, stories and e2e specs are off.
  
  The other packages: no behaviour change. Exported functions and public class members now spell the return type they
  already had: components return `ReactElement` (or `ReactElement | null`), panel overrides their base's node type,
  Pulumi helpers an object type of their resources, and zod factories their schema type. `tableInput` keeps its inferred
  schema type with a reasoned disable.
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
- Updated dependencies [62c7ae1]
- Updated dependencies [37e1aa8]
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
- Updated dependencies [a1eb70f]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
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
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/runway@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
