# @stackra/tenancy

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/console@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/scheduler@0.39.0
  - @stackra/scope@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/scheduler@0.38.0
  - @stackra/scope@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/console@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/console@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/scheduler@0.37.1
  - @stackra/scope@0.37.1

## 0.37.0

### Minor Changes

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
- 33a32a6: Postgres drivers for `TenantDirectory`, `TenantMembers`, `TenantProfile`, `TenantTokens`, `TenantPlacement` and
  `TenantShares` (ADR 0541, accepted). `TenantDirectory` keeps tenants in `tenancy.tenants` and adds each tenant's scope
  node. `TenantMembers` keeps members and invitations in `tenancy.memberships` and `tenancy.invitations`, on the server.
  `TenantProfile` keeps each tenant's profile in `tenancy.profiles`. `TenantTokens` keeps token hashes in
  `tenancy.issued_tokens`; an anonymous call resolves one through the system function `tenancy.find_tenant_token`.
  `TenantPlacement` keeps each tenant's region and cell in `tenancy.placed_tenants` (`PlacedTenantService.place` at
  sign-up). `TenantShares` keeps one copy of each share per party in `tenancy.share_parties`, and a party makes only its own moves
  in the other's copy: only the receiver accepts or declines, and a party revokes in its own name only.
  
  The new `TenantStoresConfig` (`tenancy.tenant_stores`) picks each driver, and boot fails when a deployed environment
  (`preview`, `staging`, `production`) keeps any of the six stores in memory. `TenantMembersConfig`
  (`tenancy.tenant_members`) holds the owner role, the outside-member roles and the invitation lifetime. A `TenantDraft`
  may name its `parent` node.
  
  Upgrade: run the six new migrations, grant the app's database role `EXECUTE` on `tenancy.find_tenant_token`, place
  every existing tenant (`PlacedTenantService.place`) and establish its profile (`ProfileService.establish`), then set
  `config.tenancy.tenant_stores.directory`, `.members`, `.profile`, `.tokens`, `.placement` and `.shares` to `postgres`
  in runway for every deployed environment.
- f135059: A `secret` driver of `KeyProvider` (`SecretKeyProviderDriver`, STA-3671, ADR 0188 amendment of 2026-12-08): a root key
  read by name from the bound `SecretStore` (`STACKRA_TENANT_ROOT_KEYS`, renamed by `TenantKeysConfig.rootKeysSecret`;
  on Cloudflare Workers it lives in the Secrets Store) wraps each tenant's data keys with Web Crypto (AES-256-GCM key
  wrapping, the tenant, key id and root version bound as additional data). It runs on the engine and on Workers
  (`runtimes: ["node", "worker"]`) and keeps nothing an isolate needs beyond a cache, so data one isolate sealed another
  opens. The root key is versioned (`r2:…,r1:…`, the highest current): `rewrap()` re-wraps a tenant's keys under the
  current version, appended to the new append-only `tenancy.tenant_data_key_wraps` table (migration `0003`), and
  `pending()` counts the keys the old version is still needed for. An unset or malformed root key fails the first
  resolve, naming the secret only.
  `TenantDataKeyStore` gains `wrapsOf` and `addWrap` with defaults, so an existing store driver keeps working; the
  `postgres` store runs on Workers too. `importTenantRootKeys`, `wrapTenantDataKey` and `unwrapTenantDataKey` are
  exported from `./node` for tools, and `wrappedByOf` from `.`.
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
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [ef71f40]
- Updated dependencies [999fbe2]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/ui@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/scheduler@0.37.0
  - @stackra/events@0.37.0
  - @stackra/scope@0.37.0
  - @stackra/model@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/database@0.36.1
  - @stackra/model@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/console@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/scheduler@0.36.1
  - @stackra/scope@0.36.1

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
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
  - @stackra/scope@0.36.0
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/scheduler@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/model@0.36.0
  - @stackra/console@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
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

### Patch Changes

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
- Updated dependencies [16e6993]
- Updated dependencies [030d798]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [9648943]
- Updated dependencies [c2c1b23]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [4f170a1]
- Updated dependencies [06dfe27]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/console@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/events@0.35.0
  - @stackra/model@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/container@0.35.0
  - @stackra/scheduler@0.35.0
  - @stackra/scope@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 80130cb: **Breaking for anyone who builds `TenantScopeOwnershipDriver` by hand: its constructor now requires the `Database`.** `@stackra/tenancy` is still 0.x (and every `@stackra/*` package shares one fixed version), so this ships as a minor bump. The `ScopeOwnership` port and `holds(actor, scope)` are unchanged.
  
  ### Compatibility
  
  - **Before:** `new TenantScopeOwnershipDriver(tree)`. **After:** `new TenantScopeOwnershipDriver(tree, database)`, where `database` is the member's connected `Database` (`@stackra/database`).
  - **Generated wiring:** the tenancy manifest's `ScopeOwnership` entry now lists `Database` as the driver's second dependency. Run `stackra gen` after upgrading so the wiring passes it. The member must bind a `Database`; every member that runs the inbox, the approval executor or automations already does.
  - **If you upgrade without regenerating:** `stackra gen --check` (the template's `gen:check`, run by its pre-commit hook and CI) reports the wiring stale, and a hand-built driver fails to type-check (`Expected 2 arguments, but got 1`). A member that ships the stale wiring anyway fails closed: the check throws for every tenant actor, so no tenant actor is trusted wrongly, but inbox receipts, approvals and automation releases from tenant actors fail until the wiring passes the database. Platform actors are unaffected.
  
  ### What changed
  
  `TenantScopeOwnershipDriver` now reads the scope tree from the root of the scope's path, as `CallIsolationDriver` does. With the Postgres scope tree, its row security shows no node outside a scope session and only a branch's own subtree inside one, so the check answered "not held" for tenant actors: the inbox downgraded every tenant sender to the platform actor (and logged `outbox.actor_downgraded` for each receipt), and the approval executor and an automation's release, which ask the same question outside a scope session or inside a branch's, could refuse a requester or principal of the scope's own tenant.
  
  New integration tests prove, on real Postgres row security and the real `CallIsolationDriver`, that a queued job, an outbox relay delivery, a cross-app fan-out, an inbox receipt and a workflow step each see only their own tenant's rows, refuse a unit whose actor and scope name different tenants, and leave no `app.*` setting or role on the pooled connections they used (STA-1717).

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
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
- 2e0edff: The web `Form` now validates through ARIA (`validationBehavior="aria"`) by default, with or without a schema `form`.
  Before, only the form given a schema `form` set it, so a form without one kept React Aria's `native` default and every
  consumer had to pass `validationBehavior="aria"` itself.
  
  **Behaviour change for a `Form` without a schema handle (`form`):** before this release the browser blocked its
  submit when a field was empty but `isRequired`, or broke its `type`, `minLength` or `pattern`, and showed the
  browser's own message. Now the submit goes through: React Aria marks a required field with `aria-required` only and
  shows no error for an empty one, so `onSubmit` receives the empty or malformed values. To keep the old behaviour, pass
  `validationBehavior="native"` to that `Form`; otherwise check the values in `onSubmit`. An explicit value always wins
  over the default. A `Form` with a schema handle already validated through ARIA and is unchanged. The native `Form` is
  unchanged: it is a `View` with no browser validation.
  
  `@stackra/tenancy`: the `MembersPage` invite form and the `OrganizationPage` profile form do not check their values
  themselves, so each now passes `validationBehavior="native"` and keeps blocking an empty or malformed submit as before.
- Updated dependencies [4d1952d]
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [5ef9f71]
- Updated dependencies [6c6f275]
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [9704a3b]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [a1e3a6f]
- Updated dependencies [6add9b1]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
- Updated dependencies [601c9a3]
  - @stackra/scheduler@0.34.0
  - @stackra/config@0.34.0
  - @stackra/console@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/model@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/container@0.34.0
  - @stackra/events@0.34.0
  - @stackra/scope@0.34.0

## 0.33.1

### Patch Changes

- bf2c6ea: A product can ship its own `KeyProvider` driver. `@stackra/tenancy` declared a closed `DriverRegistry` entry for the
  port (`"ephemeral" | "kms"`), so a member's generated wiring that also names a product's driver failed with TS2717,
  and the shipped `TenantKeysConfig$` refused the name at config parse.
  
  - The `KeyProvider` port has no `~key` brand, and tenancy declares no registry entry for it: the member's generated
    wiring declares the names it has, as for identity's `AppApprovalChallenges`.
  - `TenantKeysConfig$.driver` takes any non-empty driver name (default `ephemeral`); the container refuses a name no
    driver has when it resolves the port.
- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/database@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/scheduler@0.33.1
  - @stackra/scope@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/model@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/console@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Minor Changes

- 03da426: `runAsTenant` (`@stackra/tenancy/testing`) now sets `app.tenant_id` transaction-locally in every transaction that starts inside it on a connected database (a factory's flush, a `database.transaction`), so a test's setup rows pass the tenant policy under a role without `BYPASSRLS`, instead of being refused by row-level security. It still opens no transaction itself, sets no scope setting and proves nothing about isolation (`asTenant` does). The session-setting check allows this one testing path.
- 93d63bb: Tenancy ships the per-tenant `KeyProvider` (ADR 0188 decision 2, amendment 2026-11-09). `TenantKeysConfig` (`tenancy.tenant_keys`) picks the driver: `ephemeral` (the default, random keys per tenant in memory, for dev and tests) or `kms`, which keeps each tenant's data keys wrapped by a regional AWS KMS key under the encryption context of tenant and key id, mints `k1` on a tenant's first seal, rotates to `k<n+1>` and never retires an old key, so data sealed earlier still opens. The wrapped keys live behind the new `TenantDataKeyStore` port: `memory`, or `postgres` in the append-only, tenant-owned `tenancy.tenant_data_keys` (row-level security on `tenant_id`), and each mint records `TenantDataKeyMinted`. Both drivers refuse a platform call: a tenant data key needs `withTenant`. Unwrapped keys are cached per tenant (`cacheSeconds`, `cacheTenants`). Contracts gives `KeyProvider` its driver key and exports `kmsKeyContext`.

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [ad4e5bf]
- Updated dependencies [246594d]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [22493bf]
  - @stackra/actions@0.33.0
  - @stackra/scope@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/model@0.33.0
  - @stackra/database@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/scheduler@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/console@0.33.0
  - @stackra/container@0.33.0
  - @stackra/events@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [2c6be3c]
- Updated dependencies [54db249]
  - @stackra/scope@0.32.0
  - @stackra/ui@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/database@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/scheduler@0.32.0
  - @stackra/model@0.32.0
  - @stackra/console@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
- Updated dependencies [7179d1a]
  - @stackra/actions@0.31.0
  - @stackra/database@0.31.0
  - @stackra/ui@0.31.0
  - @stackra/scheduler@0.31.0
  - @stackra/scope@0.31.0
  - @stackra/model@0.31.0
  - @stackra/console@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [85cd1b5]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [d8d78f0]
- Updated dependencies [7b5a381]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [98a8940]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [15dba8d]
- Updated dependencies [d3c8b27]
- Updated dependencies [d3c8b27]
  - @stackra/actions@0.30.0
  - @stackra/ui@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/database@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/scheduler@0.30.0
  - @stackra/container@0.30.0
  - @stackra/scope@0.30.0
  - @stackra/model@0.30.0
  - @stackra/console@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Minor Changes

- 11a19a7: An implicit many-to-many pivot of tenant-owned models now stores the call's tenant. MikroORM's pivot insert names only
  the two link columns, so `t.belongsToTenant({ pivot: true })` gives a new pivot's `tenant_id` a default read from
  `app.tenant_id`, and `t.change(column).defaultSetting(setting)` gives an existing pivot the same default. Outside a
  tenant call the default is NULL, so the NOT NULL column refuses the row instead of storing it without a tenant.

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [09b2c41]
- Updated dependencies [8ad5f87]
- Updated dependencies [11a19a7]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/database@0.29.0
  - @stackra/scope@0.29.0
  - @stackra/scheduler@0.29.0
  - @stackra/model@0.29.0
  - @stackra/ui@0.29.0
  - @stackra/console@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/scheduler@0.28.0
  - @stackra/database@0.28.0
  - @stackra/scope@0.28.0
  - @stackra/model@0.28.0
  - @stackra/ui@0.28.0
  - @stackra/console@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [4a4d817]
  - @stackra/database@0.27.0
  - @stackra/scheduler@0.27.0
  - @stackra/scope@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/model@0.27.0
  - @stackra/ui@0.27.0
  - @stackra/console@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- 9b02a7c: A host binds the actions and queries of each package module it hosts, as it does that package's services: they are
  the module's surface, so a test or a client can call one by class (`run(EnrollMemberAction, …)`) without a host class
  injecting it. A published package's manifest lists its actions and queries in `services` with their constructor
  tokens, and the host wiring binds each one with them.
- Updated dependencies [93e358e]
- Updated dependencies [9cee75d]
- Updated dependencies [a9f21b6]
- Updated dependencies [e5da198]
  - @stackra/database@0.26.0
  - @stackra/actions@0.26.0
  - @stackra/ui@0.26.0
  - @stackra/scheduler@0.26.0
  - @stackra/scope@0.26.0
  - @stackra/model@0.26.0
  - @stackra/console@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- 1d7bbc1: The contract migrations (database 0007, achievements 0004, rules 0005, segments 0003, content 0006, collaboration
  0004, workflow 0011 and webhooks 0003) now carry a reviewed squawk ignore, with its reason, above each `SET NOT NULL`
  that the migration's pre-flight checked, so a product that hosts them lints clean. The runner hashes a migration
  without its lint lines, so no checksum changes, and nothing runs differently.
  
  New contract steps can set NOT NULL without scanning the table under an exclusive lock:
  `t.belongsToTenant({ contract: true, safeNotNull: true })`, or `t.change(column).notNull({ safe: true })`, adds a
  `NOT VALID` check, then validates it, sets NOT NULL and drops the check in a later step. The released migrations keep
  their form.
- Updated dependencies [1d7bbc1]
- Updated dependencies [dc9da69]
- Updated dependencies [8f8ddcf]
- Updated dependencies [3942ab1]
  - @stackra/database@0.25.0
  - @stackra/scheduler@0.25.0
  - @stackra/scope@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/model@0.25.0
  - @stackra/ui@0.25.0
  - @stackra/console@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
- Updated dependencies [2df7162]
- Updated dependencies [2df7162]
  - @stackra/actions@0.24.0
  - @stackra/database@0.24.0
  - @stackra/scope@0.24.0
  - @stackra/scheduler@0.24.0
  - @stackra/model@0.24.0
  - @stackra/ui@0.24.0
  - @stackra/console@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Minor Changes

- 12f4836: The tenancy contract step. A new migration in each package (`achievements.0004`, `rules.0005`, `segments.0003`,
  `content.0006`, `collaboration.0004`, `workflow.0011`) makes `tenant_id` NOT NULL on the tables the expand step gave
  it, makes the tenant equality `pol_<table>_tenant_id` each table's one permissive policy, and keeps the scope path only
  as a restrictive policy, which narrows a session inside its tenant and never widens it. The models of those tables now
  carry `BelongsToTenant`, so a row is filled from the running tenant call.
  
  Each migration first counts the rows with no tenant. If any table has one, it refuses before changing anything and
  names each table's count. An environment that wrote rows in the expand step outside a tenant call runs the tenant
  backfill (RUNWAY 4c) first, then migrates again. After this step, these tables are written only inside a tenant call.
  
  `t.belongsToTenant({ contract: true })` is the macro's form for that step: `SET NOT NULL` on the existing column and
  the equality policy. `{ contract: true, nullable: true }` is the platform form's contract step: the column stays
  nullable under the `platform` policy, as search uses it. The packages ship an int test tier (`test:int`) for these migrations.

### Patch Changes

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
- Updated dependencies [12f4836]
- Updated dependencies [82238da]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
- Updated dependencies [a42a80c]
- Updated dependencies [dee48f0]
  - @stackra/database@0.23.0
  - @stackra/ui@0.23.0
  - @stackra/actions@0.23.0
  - @stackra/scheduler@0.23.0
  - @stackra/scope@0.23.0
  - @stackra/model@0.23.0
  - @stackra/console@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Minor Changes

- 940e198: Calls from branch users now work, directly and through a service or an agent. A user's token is often issued for a
  branch, so the user's `scopeId` is the branch's id, not the tenant's. `CallIsolationDriver` used to compare those ids
  as they were, so a branch user was refused in its own tenant, and so was a service or an agent of the tenant acting
  for that user. It now reads every scope a user, an agent or a service claims through the scope tree and compares
  tenants: a branch counts as the tenant above it, and the call runs with that tenant set, never the branch id. A user
  from another tenant's branch is still refused, and so is a claimed scope the tree does not show or one above every
  tenant (`tenant_scope_mismatch`). A tree read that fails fails the call; it never lets the call through.
  
  `CallAuthenticator` no longer compares the service's and the user's scope ids itself, since it cannot see the tree;
  `CallIsolationDriver` now owns that rule.

### Patch Changes

- 786848c: A branch user can now complete an action that needs approval. The isolation already ran a branch user's call as the
  tenant above the branch, but the pipeline still labelled what the call wrote with the branch id, so the approval
  binding was refused by the tenant's row policy and the request could not be parked.
  
  `CallIsolation.run` now hands its work the actor it runs as, with the tenant from the scope tree. The pipeline takes
  that tenant as the call's `scopeId`, on the descriptor and on `ctx`, before any step inside the isolation runs. So the
  approval binding and request, usage and analytics events, published events, audit entries and the query cache key
  all carry the tenant. The branch the user acts from stays on the new `CallDescriptor.branchScopeId`, and the actor is
  unchanged. With no isolation bound, nothing changes: `scopeId` and `branchScopeId` are both the actor's own claim.
  
  Rate limits and idempotency keys are now per tenant for a branch user: all branches of one tenant share the tenant's
  buckets and keys, as tenant-level users already did.
  
  The access log and the Postgres audit trail now store a branch user's records in the tenant's chain, not under the
  branch id. `AccessRecord` has an optional `scopeId`, which `AccessLogExplorer` fills from the call's context, and
  `AccessLogService.record` takes it as an optional last argument.
- 227dd7a: `runAsTenant(T, work)` now refuses a new `BelongsToTenant` row that `work` saves with a `tenantId` other than `T`.
  Before, a model factory whose `definition()` set `tenantId` silently replaced the tenant `runAsTenant` gives, so a
  test arranged its rows in a random tenant and failed far from the cause. The flush now throws, for example
  `Member was created in runAsTenant(scp_A) with tenantId scp_X: does its factory definition() set tenantId? Leave it
  to runAsTenant.` It catches every way of setting it: the factory definition, `create({ tenantId })` and a direct
  insert through the entity manager. A `tenantId` equal to `T` is fine; a test that needs another tenant's row creates
  it in `runAsTenant(B, …)`. Outside `runAsTenant`, and in production, nothing changes: the check lives in `./testing`.
  
  Fix these factories before taking this version, or their tests fail: OS scheduling-calendar `booking.factory.ts` and
  `resource-record.factory.ts`, and OS tenancy `membership.factory.ts`.
- Updated dependencies [b394912]
- Updated dependencies [786848c]
  - @stackra/database@0.22.0
  - @stackra/actions@0.22.0
  - @stackra/scheduler@0.22.0
  - @stackra/scope@0.22.0
  - @stackra/model@0.22.0
  - @stackra/ui@0.22.0
  - @stackra/console@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Minor Changes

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

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/model@0.21.0
  - @stackra/database@0.21.0
  - @stackra/scheduler@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/ui@0.21.0
  - @stackra/console@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/scope@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [80d121b]
- Updated dependencies [a7b7e58]
- Updated dependencies [19a9222]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/database@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/scheduler@0.20.0
  - @stackra/scope@0.20.0
  - @stackra/model@0.20.0
  - @stackra/ui@0.20.0
  - @stackra/console@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- 58e3066: `actingScopeId(actor)` and `claimedScopeIds(actor)` move to `@stackra/contracts`: the one answer to which tenant a call acts
  in (an agent's own `scopeId`, else the tenant of the human it acts for; any other actor's own `scopeId`). Every place
  that read `actor.scopeId` as the call's tenant now reads it: the pipeline's `CallDescriptor.scopeId` and `ctx.scopeId`
  (so rate limits, meters, idempotency, query cache keys, approvals and audit entries follow), the queue's job actor and
  unique key, IAM's node lookup, the automation principal check, the access-log outbox sink's `scopeId` stamp, and
  `PostgresAuditTrailDriver`, which now records an agent with no tenant of its own in its human's tenant instead of
  skipping it. A platform agent and every other actor kind are unchanged.
- e5ac3d0: Agents with no tenant of their own now run in the tenant of the human they act for. An agent actor with no `scopeId`
  (such as a background agent acting for its owner) used to run with `app.tenant_id = ''` and see none of its owner's
  tenant rows; `TenantIsolationService.withTenant` now sets its human's tenant, and `CallIsolationDriver` checks the scope
  and a running transaction's tenant against the same one. What products will see: `@stackra/panel` saved views now show
  that agent the human's tenant's views (it saw none before), and `@stackra/access-log` records of that agent's calls now
  store in the human's tenant (before, they had no tenant and were not stored). An agent with a tenant of its own keeps
  it, one with no tenant anywhere stays a platform call, and every other actor kind keeps its own `scopeId`.
- d2b3d22: A column can default to a transaction setting: `.defaultSetting("app.x")` writes
  `default nullif(current_setting('app.x', true), '')`, so a writer that names no value stores the call's setting and
  rows that predate the column stay null (refused on a `uuid` column for now). `t.belongsToTenant({ expand: true })` uses
  it for the expand step of an existing table: a nullable, indexed `tenant_id` filled from `app.tenant_id`, and no
  policy, so the table keeps the one it has until the contract step makes the tenant equality its one permissive policy
  (ADR 0347 decision 1; tenancy audit 2026-11-07, gap D).
- eafb209: `CallIsolationDriver` refuses an agent actor with a tenant (its own `scopeId`, or else that of the human it acts for)
  whose scope the tree does not show at that path, whose granted scopes are all unknown, or whose scope sits above every
  tenant (`tenant_scope_mismatch`), before any transaction or setting, the same as a tenant user. It used to run such a
  call in the agent's own tenant. An agent that carries only its human's tenant is now also refused in another tenant's
  scope. An agent with no tenant (acting for a platform user) stays a platform call; service actors are unchanged.
- d22e767: `CallIsolationDriver` refuses several granted scopes that span tenants with `tenant_scope_mismatch`. They are one
  session, so paths in two tenants (or in a tenant and above every tenant) read both through the ancestor policies.
  Several scopes that all resolve alike now follow the single-scope rules of the first: a job or system call takes
  their tenant, and a user is held to its own.
- e283a31: `CallIsolationDriver` refuses a user actor that claims a tenant but calls in a scope the tree shows above every
  tenant (the platform root, a product), with `tenant_scope_mismatch`, before the isolation transaction opens. Such a
  call kept its own `app.tenant_id` while its scope paths covered every tenant's ancestor-RLS rows. A platform user (no
  `scopeId`) in that scope stays a platform call, and job, system and agent actors keep their rules.
- 27f2b3f: `CallIsolationDriver` refuses a user with a tenant whose scope the scope tree does not show at that path
  (`tenant_scope_mismatch`), also when several granted scopes are all unknown. It used to run such a call in the user's own
  tenant, so a forged reference above the tenant (its own id with the path `platform`) set `app.scope_paths` over more
  than the tenant. A platform user (no `scopeId`) stays a platform call; job and system actors keep their
  `tenant_scope_unresolved` refusal. `asTenant` now shows each scope option in its tree as the tenant's own node or a
  branch under it, so a scoped `asTenant` call keeps running.
- 15d8a1b: A nested `TenantIsolationService.withTenant` flushes its own writes before it puts the enclosing tenant back. The ORM
  writes a savepoint's pending changes only after its callback returns, so they used to be checked by row security and
  read `app.tenant_id` as the enclosing tenant, which refused or misplaced a row the nested call created.
- bc5a0ab: `TenantIsolationService.withTenant` puts the enclosing tenant back when it runs inside a running transaction. A
  released savepoint keeps a `set_config(…, true)` until the outer transaction ends, so a nested call used to leave
  `app.tenant_id` on the inner tenant for the rest of the caller's transaction while `ACTIVE_TENANT` had reverted.
- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [b59aa22]
- Updated dependencies [bac874e]
- Updated dependencies [12f25aa]
- Updated dependencies [e5f5432]
- Updated dependencies [40fda23]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [dd9427a]
- Updated dependencies [4a23af8]
- Updated dependencies [fc845f4]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
- Updated dependencies [d2b3d22]
  - @stackra/contracts@0.19.0
  - @stackra/actions@0.19.0
  - @stackra/database@0.19.0
  - @stackra/model@0.19.0
  - @stackra/ui@0.19.0
  - @stackra/console@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/scheduler@0.19.0
  - @stackra/scope@0.19.0

## 0.18.1

### Patch Changes

- @stackra/scheduler@0.18.1
  - @stackra/actions@0.18.1
  - @stackra/database@0.18.1
  - @stackra/model@0.18.1
  - @stackra/ui@0.18.1
  - @stackra/console@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/scope@0.18.1

## 0.18.0

### Patch Changes

- @stackra/scheduler@0.18.0
  - @stackra/actions@0.18.0
  - @stackra/database@0.18.0
  - @stackra/model@0.18.0
  - @stackra/ui@0.18.0
  - @stackra/console@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/scope@0.18.0

## 0.17.2

### Patch Changes

- @stackra/scheduler@0.17.2
  - @stackra/actions@0.17.2
  - @stackra/database@0.17.2
  - @stackra/model@0.17.2
  - @stackra/ui@0.17.2
  - @stackra/console@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/scope@0.17.2

## 0.17.1

### Patch Changes

- @stackra/actions@0.17.1
  - @stackra/database@0.17.1
  - @stackra/model@0.17.1
  - @stackra/ui@0.17.1
  - @stackra/console@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/scheduler@0.17.1
  - @stackra/scope@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/database@0.17.0
  - @stackra/model@0.17.0
  - @stackra/ui@0.17.0
  - @stackra/console@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/scheduler@0.17.0
  - @stackra/scope@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/scheduler@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/database@0.16.0
  - @stackra/model@0.16.0
  - @stackra/ui@0.16.0
  - @stackra/console@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/scope@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/scope@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/database@0.15.0
  - @stackra/model@0.15.0
  - @stackra/ui@0.15.0
  - @stackra/console@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/scheduler@0.15.0

## 0.14.4

### Patch Changes

- @stackra/actions@0.14.4
  - @stackra/database@0.14.4
  - @stackra/model@0.14.4
  - @stackra/ui@0.14.4
  - @stackra/console@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/scheduler@0.14.4
  - @stackra/scope@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/database@0.14.3
  - @stackra/model@0.14.3
  - @stackra/ui@0.14.3
  - @stackra/console@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/scheduler@0.14.3
  - @stackra/scope@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/database@0.14.2
  - @stackra/model@0.14.2
  - @stackra/ui@0.14.2
  - @stackra/console@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/scheduler@0.14.2
  - @stackra/scope@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/database@0.14.1
  - @stackra/model@0.14.1
  - @stackra/ui@0.14.1
  - @stackra/console@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/scheduler@0.14.1
  - @stackra/scope@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/database@0.14.0
  - @stackra/model@0.14.0
  - @stackra/ui@0.14.0
  - @stackra/console@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/scheduler@0.14.0
  - @stackra/scope@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/database@0.13.0
  - @stackra/model@0.13.0
  - @stackra/ui@0.13.0
  - @stackra/console@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/scheduler@0.13.0
  - @stackra/scope@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/database@0.12.0
  - @stackra/model@0.12.0
  - @stackra/ui@0.12.0
  - @stackra/console@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/scheduler@0.12.0
  - @stackra/scope@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/database@0.11.1
  - @stackra/model@0.11.1
  - @stackra/ui@0.11.1
  - @stackra/console@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/scheduler@0.11.1
  - @stackra/scope@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/database@0.11.0
  - @stackra/model@0.11.0
  - @stackra/ui@0.11.0
  - @stackra/console@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/scheduler@0.11.0
  - @stackra/scope@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
- Updated dependencies [aea9b1d]
  - @stackra/contracts@0.10.0
  - @stackra/database@0.10.0
  - @stackra/scheduler@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/ui@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/scope@0.10.0
  - @stackra/model@0.10.0
  - @stackra/console@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [be4a198]
- Updated dependencies [9bb5d55]
- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [b174a17]
- Updated dependencies [681d01a]
- Updated dependencies [f9c825d]
  - @stackra/console@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/model@0.9.0
  - @stackra/ui@0.9.0
  - @stackra/container@0.9.0
  - @stackra/scheduler@0.9.0
  - @stackra/database@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/scope@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
  - @stackra/database@0.8.0
  - @stackra/container@0.8.0
  - @stackra/scheduler@0.8.0
  - @stackra/scope@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/model@0.8.0
  - @stackra/ui@0.8.0
  - @stackra/console@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/scheduler@0.7.1
  - @stackra/actions@0.7.1
  - @stackra/database@0.7.1
  - @stackra/model@0.7.1
  - @stackra/ui@0.7.1
  - @stackra/console@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/scope@0.7.1

## 0.7.0

### Minor Changes

- 1f5bf76: Four more tenancy kit blocks in `@stackra/tenancy/react`: `TenantPicker` (choose an organisation, by default from the
  signed-in person's memberships), `MemberPicker` (choose a member, from the host's search), `OrganizationPage` (read and
  save the organisation's profile, list its legal entities and domains) and `MembersPage` (list members, change a role,
  remove a member, invite, and list and revoke invitations, with the host's words for the last-owner and external-role
  refusals). The pages talk to the server through two new client ports in the new `@stackra/tenancy/contracts` entry,
  `TenantProfile` and `TenantMembers`, with memory drivers in `./testing`; the root entry adds the `LastOwnerRefusedError`
  and `ExternalRoleNotAllowedError` refusals. Every word comes from the host in `labels`. The showcase lists the four
  under Blocks.

### Patch Changes

- @stackra/actions@0.7.0
  - @stackra/database@0.7.0
  - @stackra/model@0.7.0
  - @stackra/ui@0.7.0
  - @stackra/console@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/scheduler@0.7.0
  - @stackra/scope@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/database@0.6.1
  - @stackra/model@0.6.1
  - @stackra/ui@0.6.1
  - @stackra/console@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/scheduler@0.6.1
  - @stackra/scope@0.6.1

## 0.6.0

### Minor Changes

- c64a55d: `TenantMenu`, the tenancy kit's membership switcher (ADR 0504), in `@stackra/tenancy/react` (a menu behind a
  button) and in the new `@stackra/tenancy/native` entry (a list for the app's own sheet). It reads the container's
  `TenantSwitcher` through `useTenant` and `useTenantSwitcher`, takes every word from the host in `labels`, and reports
  `onSwitched` (and `onError` on native).

### Patch Changes

- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [2256bf6]
- Updated dependencies [1677615]
- Updated dependencies [1677615]
- Updated dependencies [fb29d41]
- Updated dependencies [4fcb66d]
- Updated dependencies [d53d9d3]
- Updated dependencies [712fb89]
  - @stackra/console@0.6.0
  - @stackra/database@0.6.0
  - @stackra/ui@0.6.0
  - @stackra/scheduler@0.6.0
  - @stackra/scope@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/model@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4fa949b]
  - @stackra/database@0.5.1
  - @stackra/scheduler@0.5.1
  - @stackra/scope@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/model@0.5.1
  - @stackra/console@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- 104d9f4: `@stackra/tenancy/node` exports `TENANCY_ENTITIES`, the committed entity list of its `ApprovalBinding` model, which a
  hosting service's generated registrations import (STA-1874).
- @stackra/actions@0.5.0
  - @stackra/database@0.5.0
  - @stackra/model@0.5.0
  - @stackra/console@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/scheduler@0.5.0
  - @stackra/scope@0.5.0

## 0.4.0

### Minor Changes

- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).
- dedaa81: Add the approval binding store for the approval stage (STA-1724, ADR 0509): the `ApprovalBinding` model and its first
  migration (`tenancy.approval_bindings`, `BelongsToTenant` with the forced tenant policy, insert-only with UPDATE revoked),
  `PostgresApprovalBindingStoreDriver` (insert, read by approval id, prune; no update) behind `@stackra/actions`'
  `ApprovalBindingStore` port, and `PruneApprovalBindingsAction`, the daily job that deletes a binding 24 hours plus `AUDIT_HOT_RETENTION` (397 days)
  after its `expiresAt`. The prune takes `PruneApprovalBindingsInput` and returns `PruneApprovalBindingsOutput` (`deleted`), so tenancy
  depends on `@stackra/validation` and `zod` (STA-1884).

### Patch Changes

- 1856ee0: Add `ApprovalBindingPermissions` with `prune = Permission.L4.system()` (`tenancy.approval_binding.prune`), which clears
  gen's `permission_unknown` for `PruneApprovalBindingsAction` (STA-1890, ADR 0513).
- a7eaed4: `CallIsolationDriver` takes the `ScopeTree` and resolves `app.tenant_id` from the call's scope for `job` and `system`
  actors (STA-1823, ADR 0495 note of 2026-11-01): the tenant is `tenantOf(tree, scope)`, a branch resolves to its parent
  tenant, and a scope the tree does not show is refused with the new `TenantScopeUnresolvedError`
  (`tenant_scope_unresolved`) instead of running with an empty tenant. Any other actor keeps its own `scopeId` and a scope
  of another tenant is refused with the new `TenantScopeMismatchError` (`tenant_scope_mismatch`). The constructor gains a
  third `ScopeTree` argument; `asTenant` supplies an empty tree and runs a platform call as a staff user.
- Updated dependencies [71b37fc]
- Updated dependencies [7a94bc4]
- Updated dependencies [a7eaed4]
- Updated dependencies [a8c358a]
- Updated dependencies [0b660e0]
- Updated dependencies [0b660e0]
- Updated dependencies [3ce01cf]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [ef987d9]
- Updated dependencies [a8c358a]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [4f3f1ed]
- Updated dependencies [e070131]
- Updated dependencies [d675b4d]
- Updated dependencies [3df2c07]
- Updated dependencies [2d6bb63]
- Updated dependencies [7dc74f6]
- Updated dependencies [d9bf3c2]
- Updated dependencies [90f55b1]
- Updated dependencies [1c22c33]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [5fc0db7]
- Updated dependencies [36dbd49]
- Updated dependencies [2bbc0e8]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/scope@0.4.0
  - @stackra/console@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/database@0.4.0
  - @stackra/container@0.4.0
  - @stackra/model@0.4.0
  - @stackra/scheduler@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Minor Changes

- a60f4e9: Add `CallIsolationDriver` to `./node` (STA-1699, ADR 0495): the `CallIsolation` of the action pipeline and of every
  background unit, which sets the scope and the tenant settings transaction-locally in one transaction, read-only for a
  query. Add `asTenant(tenantId, work)` to `./testing`, which runs the real isolation on the current database, and the
  `test:int` tier with real-Postgres isolation tests under a role without `BYPASSRLS`.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [a60f4e9]
- Updated dependencies [c4443b5]
- Updated dependencies [b00096a]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [be75ede]
- Updated dependencies [f05c8e5]
  - @stackra/actions@0.3.0
  - @stackra/database@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/model@0.3.0
  - @stackra/scheduler@0.3.0
  - @stackra/scope@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [cfdcdf8]
- Updated dependencies [2d5a888]
- Updated dependencies [1a9259b]
- Updated dependencies [9085c41]
  - @stackra/actions@0.2.0
  - @stackra/database@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/scheduler@0.2.0
  - @stackra/scope@0.2.0
  - @stackra/model@0.2.0
  - @stackra/container@0.2.0

## 0.1.0

### Minor Changes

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
- f7a2d36: Add `BelongsToTenantOrPlatform` and `t.belongsToTenant({ nullable: true })` (a `NULL` tenant is the platform's, under an
  `equalsOrUnset` policy), `TenantTokenService` over the `TenantTokens` port (opaque `ttk_` tokens stored by SHA-256,
  resolved per purpose, for anonymous calls such as iCal feeds), the `TenantBillingContacts` port with its memory driver,
  and a new `./testing` entry with `fakeTenantId`, `tenantActor` and `runAsTenant`.
- 2787c1e: Add `@stackra/tenancy`: tenant isolation in Postgres (`BelongsToTenant`, the `t.belongsToTenant()` macro with its
  equality policy on `tenant_id`, and `TenantIsolationService.withTenant` in `./node`), the tenant level as scope data
  with the tenancy step of the resolver chain, the scheduler's per-tenant `TenancyCronScopesDriver`, and the client's `TenantSwitcher` with `useTenant` and `useTenantSwitcher`.
- a45c902: Add sandbox tenants (`TenantEnvironment`, `SandboxTenantService`, the `SandboxTenants` port and its memory driver; a
  membership may carry `environment`) and consented cross-tenant shares from ADR 0343 (`TenantShareService` with
  propose, accept, decline, revoke, `flows` and cross-region `release` under the `TransferCheck` port, `revocationPlan`,
  the `TenantShares` port and its memory driver, and the `ShareTransitionInvalidError`, `TransferRefusedError` and
  `SandboxNotFoundError` refusals).
- 2c0ea71: Placement (stackra-310). `@stackra/database` adds the `ConnectionResolver` port and `PRIMARY_CONNECTION`
  (`./contracts`), the free one-pool `PrimaryConnectionResolverDriver` (`./node`) and `DatabaseConfig.region`, the runway
  region key of the deployment. `@stackra/tenancy` adds the placement map: the `Placement` type (a tenant's `region` and
  `cell`), the `TenantPlacement` port with `MemoryTenantPlacementDriver`, `tenantOf`, `RegionGuardDriver` (a
  `TenancyCheck` that refuses `region_mismatch` with `RegionMismatchError` when a call's tenant is placed in another
  region, and fails closed without a placement or a region key) and `TenantPlacementConnectionResolverDriver`, which names
  the tenant's cell.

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
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [f81699d]
- Updated dependencies [f7fb4ad]
- Updated dependencies [e7a388a]
- Updated dependencies [68dd2a5]
- Updated dependencies [e0f2fc8]
- Updated dependencies [2787c1e]
- Updated dependencies [df3f38b]
- Updated dependencies [4413118]
- Updated dependencies [a6ec591]
- Updated dependencies [38fb3e2]
- Updated dependencies [bc4acfc]
- Updated dependencies [99665bb]
- Updated dependencies [8ead1a8]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [94ae85f]
- Updated dependencies [dddbbcd]
- Updated dependencies [856995c]
- Updated dependencies [e7ee0a4]
- Updated dependencies [ca85d59]
- Updated dependencies [d72a734]
- Updated dependencies [9841d79]
- Updated dependencies [f6d1a76]
- Updated dependencies [c196bc6]
- Updated dependencies [49ab0e6]
- Updated dependencies [d156aa8]
- Updated dependencies [6d46e5e]
- Updated dependencies [2787c1e]
- Updated dependencies [38a5501]
- Updated dependencies [e0f2fc8]
- Updated dependencies [62c7ae1]
- Updated dependencies [c868bad]
- Updated dependencies [0d36f0d]
- Updated dependencies [a701ccb]
- Updated dependencies [a526605]
- Updated dependencies [da8bdbd]
- Updated dependencies [763e901]
- Updated dependencies [936fcb1]
- Updated dependencies [f11cbe8]
- Updated dependencies [f7a2d36]
- Updated dependencies [6bb8ea8]
- Updated dependencies [e45cd73]
- Updated dependencies [6006b78]
- Updated dependencies [483eb44]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [6f2c1f7]
- Updated dependencies [3d080e7]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [d5e5ff8]
- Updated dependencies [9841d79]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [c580aa4]
- Updated dependencies [7e60fa9]
- Updated dependencies [b62c042]
- Updated dependencies [e52a367]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [9fc14fd]
- Updated dependencies [0a20a9f]
- Updated dependencies [d5f5acf]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [ae9621e]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [f746759]
- Updated dependencies [fbaaba0]
- Updated dependencies [22ffbbf]
- Updated dependencies [2787c1e]
- Updated dependencies [376a093]
- Updated dependencies [93fa8f1]
- Updated dependencies [89548ea]
- Updated dependencies [2787c1e]
- Updated dependencies [a31d463]
- Updated dependencies [158f6cf]
- Updated dependencies [62a97c0]
- Updated dependencies [47554e7]
- Updated dependencies [e756399]
- Updated dependencies [c3ff8a7]
- Updated dependencies [3e2fc84]
- Updated dependencies [5e8114b]
- Updated dependencies [2c0ea71]
- Updated dependencies [ab9cc36]
- Updated dependencies [f04fec9]
- Updated dependencies [8a1be69]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/database@0.1.0
  - @stackra/model@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/scheduler@0.1.0
  - @stackra/scope@0.1.0

Written by Changesets on release; never edited by hand.
