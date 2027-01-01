# @stackra/scope

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/cache@0.39.0
  - @stackra/outbox@0.39.0
  - @stackra/entitlements@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/cache@0.38.0
  - @stackra/outbox@0.38.0
  - @stackra/entitlements@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/cache@0.37.1
  - @stackra/outbox@0.37.1
  - @stackra/entitlements@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [1ff0cb6]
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
  - @stackra/validation@0.37.0
  - @stackra/outbox@0.37.0
  - @stackra/cache@0.37.0
  - @stackra/events@0.37.0
  - @stackra/entitlements@0.37.0
  - @stackra/model@0.37.0
  - @stackra/storage@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/database@0.36.1
  - @stackra/model@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/cache@0.36.1
  - @stackra/outbox@0.36.1
  - @stackra/entitlements@0.36.1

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
- Updated dependencies [b9a59f8]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
- Updated dependencies [f895d14]
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/outbox@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/cache@0.36.0
  - @stackra/entitlements@0.36.0
  - @stackra/model@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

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
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [6b90f5f]
- Updated dependencies [9648943]
- Updated dependencies [2738f35]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [4f170a1]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/cache@0.35.0
  - @stackra/entitlements@0.35.0
  - @stackra/outbox@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/events@0.35.0
  - @stackra/model@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/container@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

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

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [4d1952d]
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
- Updated dependencies [c08a069]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/outbox@0.34.0
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/cache@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/model@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/container@0.34.0
  - @stackra/entitlements@0.34.0
  - @stackra/events@0.34.0
  - @stackra/storage@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/database@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/outbox@0.33.1
  - @stackra/entitlements@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/model@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/cache@0.33.1

## 0.33.0

### Minor Changes

- 4937622: Three kit blocks (ADR 0504). `@stackra/scope/react` adds `ScopePicker`: the host's scopes as a tree nested by path,
  or a search field above `searchThreshold` scopes (8 by default); choosing one sets the active scope that `useScope`
  reads. `@stackra/entitlements` gains a `./react` entry with `EntitlementGate`, which shows its children only while the
  plan grants an entitlement (asked through the container's `EntitlementSource`), its `fallback` otherwise, and nothing
  while the answer is pending. `@stackra/i18n/react` adds a headless `LocaleSwitcher` that binds @stackra/ui's
  `LocaleSwitcher` props to the nearest `I18nProvider`, remembers the choice and switches through `setLocale` or the
  host's `onChange`. Every word comes from the host.
- 246594d: Core re-paths a moved scope subtree's rows for every service. A model opts in with the new `MovesWithScope` trait (@stackra/model); `repathAllRecords(from, to)` (@stackra/database) runs `CrudService.repath` on every registered model with the trait, in the caller's transaction; and `RepathOnScopeMovedListener` (@stackra/scope/node), a queued listener with back-off, runs it on every `scope.node.moved.v1`, so a service writes no re-path listener of its own. A model without the trait is never touched; a `jsonb` scope keeps its owner's own listener.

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
  - @stackra/entitlements@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/model@0.33.0
  - @stackra/database@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/outbox@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/cache@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/events@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Minor Changes

- 2c6be3c: A scope level may name the levels it sits under: `ScopeLevel.parents` (OS tenancy SPEC gap G9). `childLevelsOf` then offers, in declared order, the parent's own level when it is recursive, every level whose `parents` name the parent, and the next declared level when that level names no `parents`; a configuration without `parents` behaves exactly as before. `ScopeConfig$` refuses a parent that is not a declared level, a level as its own parent unless it is recursive, and an empty list. No migration: a node stores its level as text.

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/database@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/cache@0.32.0
  - @stackra/outbox@0.32.0
  - @stackra/entitlements@0.32.0
  - @stackra/model@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/events@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
  - @stackra/actions@0.31.0
  - @stackra/database@0.31.0
  - @stackra/outbox@0.31.0
  - @stackra/entitlements@0.31.0
  - @stackra/model@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/events@0.31.0
  - @stackra/validation@0.31.0
  - @stackra/cache@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [d8d78f0]
- Updated dependencies [7b5a381]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [98a8940]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [15dba8d]
  - @stackra/actions@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/database@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/outbox@0.30.0
  - @stackra/container@0.30.0
  - @stackra/entitlements@0.30.0
  - @stackra/model@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/config@0.30.0
  - @stackra/events@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/cache@0.30.0

## 0.29.0

### Minor Changes

- 8ad5f87: In a memory-tier testing app, `ScopeTree` now reads the nodes `ScopeNodeService` writes. `MemoryScopeTreeDriver`
  gains `readFrom(load)`: until it is seeded, every read goes to the tree `load` resolves to. The new
  `SCOPE_TESTING_PLUGIN` (registered by `@stackra/scope/testing`) points an unseeded memory tree at the Database's
  `ScopeNode` rows through `PostgresScopeTreeDriver`, so `node`, `byPath` (with the node's `level`), `ancestors` and
  `descendants` see a node added through `ScopeNodeService`, as in production. A seeded tree (`fakeScopeTree`) keeps its
  own list. Gen's Vitest setup imports `@stackra/scope/testing` for a member on `@stackra/scope`.

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [09b2c41]
- Updated dependencies [11a19a7]
- Updated dependencies [0e8f570]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/database@0.29.0
  - @stackra/entitlements@0.29.0
  - @stackra/outbox@0.29.0
  - @stackra/model@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/events@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/cache@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/database@0.28.0
  - @stackra/outbox@0.28.0
  - @stackra/entitlements@0.28.0
  - @stackra/model@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/events@0.28.0
  - @stackra/validation@0.28.0
  - @stackra/cache@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [4a4d817]
- Updated dependencies [8a70552]
  - @stackra/database@0.27.0
  - @stackra/outbox@0.27.0
  - @stackra/entitlements@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/model@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/events@0.27.0
  - @stackra/validation@0.27.0
  - @stackra/cache@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [93e358e]
- Updated dependencies [9cee75d]
- Updated dependencies [a9f21b6]
  - @stackra/database@0.26.0
  - @stackra/actions@0.26.0
  - @stackra/outbox@0.26.0
  - @stackra/entitlements@0.26.0
  - @stackra/model@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/events@0.26.0
  - @stackra/validation@0.26.0
  - @stackra/cache@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [1d7bbc1]
- Updated dependencies [dc9da69]
- Updated dependencies [8f8ddcf]
- Updated dependencies [3942ab1]
  - @stackra/database@0.25.0
  - @stackra/outbox@0.25.0
  - @stackra/entitlements@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/model@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/events@0.25.0
  - @stackra/validation@0.25.0
  - @stackra/cache@0.25.0

## 0.24.0

### Minor Changes

- 2df7162: `ConditionField`, `ServiceAckSet` and `ScopeNode` now extend `Model.global(...)`. Their tables hold no tenant data by
  design: a field registry, the service acks a workflow waits for, and the scope tree (read outside its package only
  through the `ScopeTree` port). Gen no longer warns that these models are neither tenant-owned nor global. The
  row-security audit lists their tables as platform tables. Nothing changes at run time.

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
- Updated dependencies [2df7162]
  - @stackra/actions@0.24.0
  - @stackra/database@0.24.0
  - @stackra/outbox@0.24.0
  - @stackra/entitlements@0.24.0
  - @stackra/model@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/events@0.24.0
  - @stackra/validation@0.24.0
  - @stackra/cache@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [12f4836]
- Updated dependencies [82238da]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
- Updated dependencies [a42a80c]
  - @stackra/database@0.23.0
  - @stackra/actions@0.23.0
  - @stackra/outbox@0.23.0
  - @stackra/entitlements@0.23.0
  - @stackra/model@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/events@0.23.0
  - @stackra/validation@0.23.0
  - @stackra/cache@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [b394912]
- Updated dependencies [786848c]
- Updated dependencies [acbee14]
  - @stackra/database@0.22.0
  - @stackra/actions@0.22.0
  - @stackra/events@0.22.0
  - @stackra/outbox@0.22.0
  - @stackra/entitlements@0.22.0
  - @stackra/model@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0
  - @stackra/cache@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/model@0.21.0
  - @stackra/database@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/events@0.21.0
  - @stackra/cache@0.21.0
  - @stackra/outbox@0.21.0
  - @stackra/entitlements@0.21.0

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
  - @stackra/outbox@0.20.0
  - @stackra/entitlements@0.20.0
  - @stackra/model@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/events@0.20.0
  - @stackra/cache@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [b59aa22]
- Updated dependencies [cb26737]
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
  - @stackra/cache@0.19.0
  - @stackra/config@0.19.0
  - @stackra/model@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/events@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/outbox@0.19.0
  - @stackra/entitlements@0.19.0

## 0.18.1

### Patch Changes

- @stackra/actions@0.18.1
  - @stackra/database@0.18.1
  - @stackra/model@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/events@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/cache@0.18.1
  - @stackra/outbox@0.18.1
  - @stackra/entitlements@0.18.1

## 0.18.0

### Patch Changes

- @stackra/actions@0.18.0
  - @stackra/database@0.18.0
  - @stackra/model@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/events@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/cache@0.18.0
  - @stackra/outbox@0.18.0
  - @stackra/entitlements@0.18.0

## 0.17.2

### Patch Changes

- @stackra/actions@0.17.2
  - @stackra/database@0.17.2
  - @stackra/model@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/events@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/cache@0.17.2
  - @stackra/outbox@0.17.2
  - @stackra/entitlements@0.17.2

## 0.17.1

### Patch Changes

- @stackra/actions@0.17.1
  - @stackra/database@0.17.1
  - @stackra/model@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/events@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/cache@0.17.1
  - @stackra/outbox@0.17.1
  - @stackra/entitlements@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/database@0.17.0
  - @stackra/model@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/events@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/cache@0.17.0
  - @stackra/outbox@0.17.0
  - @stackra/entitlements@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/database@0.16.0
  - @stackra/model@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/events@0.16.0
  - @stackra/cache@0.16.0
  - @stackra/outbox@0.16.0
  - @stackra/entitlements@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [0b0cf51]
  - @stackra/outbox@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/database@0.15.0
  - @stackra/model@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/events@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/cache@0.15.0
  - @stackra/entitlements@0.15.0

## 0.14.4

### Patch Changes

- @stackra/actions@0.14.4
  - @stackra/database@0.14.4
  - @stackra/model@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/events@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/cache@0.14.4
  - @stackra/outbox@0.14.4
  - @stackra/entitlements@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/database@0.14.3
  - @stackra/model@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/events@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/cache@0.14.3
  - @stackra/outbox@0.14.3
  - @stackra/entitlements@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/database@0.14.2
  - @stackra/model@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/events@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/cache@0.14.2
  - @stackra/outbox@0.14.2
  - @stackra/entitlements@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/database@0.14.1
  - @stackra/model@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/events@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/cache@0.14.1
  - @stackra/outbox@0.14.1
  - @stackra/entitlements@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/database@0.14.0
  - @stackra/model@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/events@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/cache@0.14.0
  - @stackra/outbox@0.14.0
  - @stackra/entitlements@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/database@0.13.0
  - @stackra/model@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/events@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/cache@0.13.0
  - @stackra/outbox@0.13.0
  - @stackra/entitlements@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/database@0.12.0
  - @stackra/model@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/events@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/cache@0.12.0
  - @stackra/outbox@0.12.0
  - @stackra/entitlements@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/database@0.11.1
  - @stackra/model@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/events@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/cache@0.11.1
  - @stackra/outbox@0.11.1
  - @stackra/entitlements@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/database@0.11.0
  - @stackra/model@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/events@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/cache@0.11.0
  - @stackra/outbox@0.11.0
  - @stackra/entitlements@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
- Updated dependencies [aea9b1d]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/database@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/cache@0.10.0
  - @stackra/outbox@0.10.0
  - @stackra/model@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/container@0.10.0
  - @stackra/events@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/entitlements@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [b174a17]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/model@0.9.0
  - @stackra/container@0.9.0
  - @stackra/database@0.9.0
  - @stackra/cache@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/events@0.9.0
  - @stackra/outbox@0.9.0
  - @stackra/entitlements@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
  - @stackra/database@0.8.0
  - @stackra/container@0.8.0
  - @stackra/outbox@0.8.0
  - @stackra/entitlements@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/model@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/events@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/cache@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/actions@0.7.1
  - @stackra/database@0.7.1
  - @stackra/model@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/events@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/cache@0.7.1
  - @stackra/outbox@0.7.1
  - @stackra/entitlements@0.7.1

## 0.7.0

### Patch Changes

- @stackra/actions@0.7.0
  - @stackra/database@0.7.0
  - @stackra/model@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/events@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/cache@0.7.0
  - @stackra/outbox@0.7.0
  - @stackra/entitlements@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/database@0.6.1
  - @stackra/model@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/events@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/cache@0.6.1
  - @stackra/outbox@0.6.1
  - @stackra/entitlements@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [fb29d41]
  - @stackra/database@0.6.0
  - @stackra/cache@0.6.0
  - @stackra/outbox@0.6.0
  - @stackra/entitlements@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/model@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/events@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4fa949b]
  - @stackra/database@0.5.1
  - @stackra/outbox@0.5.1
  - @stackra/entitlements@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/model@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/events@0.5.1
  - @stackra/validation@0.5.1
  - @stackra/cache@0.5.1

## 0.5.0

### Patch Changes

- @stackra/actions@0.5.0
  - @stackra/database@0.5.0
  - @stackra/model@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/events@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/cache@0.5.0
  - @stackra/outbox@0.5.0
  - @stackra/entitlements@0.5.0

## 0.4.0

### Patch Changes

- 3ce01cf: A package's entity list is a committed generated contract, `src/node/entities.gen.ts`, written by `stackra gen` and kept
  fresh by `stackra gen --check` (ADR 0294 R10 and ADR 0295, amended 2026-11-01, STA-1874). Each package's `./node` now
  ships its `<KEY>_ENTITIES` inlined in the build instead of importing the gitignored `.stackra/gen/entities/` at runtime,
  which failed: the 0.3.0 builds of these packages carry that broken import until this release. `stackra validate`
  expects the re-export from `#node/entities.gen`, and the doc standard skips `*.gen.ts` files.
- 36dbd49: Each package with models of its own exports `<MEMBER>_ENTITIES` from `./node`, which a hosting service's generated
  `registrations.ts` imports to register the package's entities; without it the service failed with TS2305 (STA-1793). `stackra validate --repository` refuses a package with own
  models whose stand-in `./node` barrel misses it.
- Updated dependencies [71b37fc]
- Updated dependencies [7a94bc4]
- Updated dependencies [a7eaed4]
- Updated dependencies [a8c358a]
- Updated dependencies [0b660e0]
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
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
- Updated dependencies [79dc807]
- Updated dependencies [5fc0db7]
- Updated dependencies [2bbc0e8]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/database@0.4.0
  - @stackra/cache@0.4.0
  - @stackra/container@0.4.0
  - @stackra/events@0.4.0
  - @stackra/outbox@0.4.0
  - @stackra/model@0.4.0
  - @stackra/entitlements@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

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
- Updated dependencies [a60f4e9]
  - @stackra/actions@0.3.0
  - @stackra/database@0.3.0
  - @stackra/cache@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/entitlements@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/events@0.3.0
  - @stackra/model@0.3.0
  - @stackra/outbox@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/validation@0.3.0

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
  - @stackra/outbox@0.2.0
  - @stackra/entitlements@0.2.0
  - @stackra/model@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/events@0.2.0
  - @stackra/validation@0.2.0
  - @stackra/cache@0.2.0

## 0.1.0

### Minor Changes

- 396e384: Packages ship their `stackra.manifest.json` (listed in `files`), and the manifest gains a `config` section that gen
  reads for package config rows instead of the `*Config` name suffix. `stackra gen --check` refuses an unshipped manifest
  (`manifest_unshipped`). New memory drivers: `ConnectionStore` (integrations), `ScopeResolver` (scope),
  `RealtimeFanout` (realtime), `ErrorReporter` (errors), `SecretStore` (config) and `FlagProvider` (feature-flags).
  Generated file headers keep ` *` on continuation lines, so every generated header changes on the next regeneration.
- 9fc14fd: Put `@stackra/rules`, `@stackra/access-log`, `@stackra/scope`, `@stackra/market-packs`, `@stackra/devices`,
  `@stackra/collaboration` and `@stackra/payments` on the framework version line beside the packages the OS catalog
  already lists, with `@stackra/segments`, which `@stackra/iam` depends on and the catalog also lacks (STA-819).
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- 376a093: Add `ScopeCacheNamespaceDriver`, the `scope` driver of the `CacheNamespace` port: cache keys sit behind the running
  call's scope id (`""` for a platform call or outside every call). `CacheConfig` gains `namespace`
  (`DriverName<CacheNamespace>`, `shared` by default), which selects the namespace driver, and `CacheNamespace` carries
  the `cache.CacheNamespace` port key. A conformance test runs every `Cache` driver with two namespaces (ADR 0150
  enforcement, STA-1442). New dependencies of `@stackra/scope`: `@stackra/actions`, `@stackra/cache`.
- 89548ea: Gate A: the package is now public (no `private` flag). Add the `./native` entry with `rememberActiveScope` (a device
  restores its last scope from the `prefs` storage area and keeps it) and the `./testing` entry with `scopeRefOf` and
  `fakeScopeTree`.
- 2787c1e: Add `@stackra/scope`: the scope tree with levels declared as data in `ScopeConfig`, the `ScopeNode` model on an
  `ltree` path with its migration, the `ScopeTree`, `ScopeResolver` and `GrantedScopes` ports, the resolver chain
  (`X-Scope-Path` header, token claim, root) with `SCOPE_PATH_HEADER` and `SCOPE_PATH_CLAIM`, the declared `ScopeDepthEntitlement`, `ActiveScopeService` and `useScope`.
- a31d463: Move a scope subtree (ADR 0411): `ScopeNodeService.move(scope, parent)` re-paths the node and its descendants in one
  statement and records `ScopeMoved` (`scope.node.moved.v1`); a parent at or below the node is `ScopeMoveInvalidError`.
  `CrudService.repath(from, to)` rewrites the `ltree` prefix of a service's own `scope_path` rows from its listener.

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
- 93fa8f1: Rename `ScopeNodeService.move(scope, parent)` to `moveSubtree(scope, parent)`, so it no longer clashes with the
  inherited `CrudService.move(id, parentId)` (the `HasTree` re-parent of one row). Behaviour is unchanged (ADR 0411).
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
- Updated dependencies [0abe92d]
- Updated dependencies [c547718]
- Updated dependencies [d72a734]
- Updated dependencies [2787c1e]
- Updated dependencies [4502f57]
- Updated dependencies [bc4acfc]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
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
- Updated dependencies [fd3427e]
- Updated dependencies [e01195a]
- Updated dependencies [783fb5b]
- Updated dependencies [c994359]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [5a25b49]
- Updated dependencies [d58a505]
- Updated dependencies [f65a9e9]
- Updated dependencies [483eb44]
- Updated dependencies [acff14a]
- Updated dependencies [fb93026]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [3a9eb7e]
- Updated dependencies [cc8db5e]
- Updated dependencies [e7a388a]
- Updated dependencies [2787c1e]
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
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [09080ac]
- Updated dependencies [0a20a9f]
- Updated dependencies [2787c1e]
- Updated dependencies [3d34a5d]
- Updated dependencies [d5f5acf]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [ae9621e]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [37e1aa8]
- Updated dependencies [f746759]
- Updated dependencies [376a093]
- Updated dependencies [a31d463]
- Updated dependencies [158f6cf]
- Updated dependencies [62a97c0]
- Updated dependencies [47554e7]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [c3ff8a7]
- Updated dependencies [3e2fc84]
- Updated dependencies [5e8114b]
- Updated dependencies [2c0ea71]
- Updated dependencies [ab9cc36]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/events@0.1.0
  - @stackra/outbox@0.1.0
  - @stackra/cache@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/database@0.1.0
  - @stackra/model@0.1.0
  - @stackra/entitlements@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
