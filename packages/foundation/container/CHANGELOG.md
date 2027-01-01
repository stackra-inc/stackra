# @stackra/container

## 0.39.0

### Patch Changes

- @stackra/contracts@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0

## 0.37.1

### Patch Changes

- @stackra/contracts@0.37.1

## 0.37.0

### Patch Changes

- efa4706: `Wiring.platform` now accepts `Container` itself, as a binding's `deps` already did (STA-2877). Gen lists `Container` in
  a member's `platform` when one of its classes injects the container (a readiness check that runs the actions pipeline
  in a request container, for one), and `Container`'s constructor is private, so it is no `AnyClass`: the generated
  `satisfies Wiring` failed with TS2322 in the service's typecheck. Nothing else changes; the container still registers
  itself and never binds `Container`.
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
- e8c0bf2: A driver a Cloudflare Worker may load now has its whole import closure checked (ADR 0542 amendment of 2026-12-09, STA-3921). The new `worker-driver-closure` rule runs in `stackra validate --repository`, so in `pnpm validate`. It reads every driver from the committed manifests. For each driver gen's Workers wiring keeps, it walks the static imports inside the workspace: relative imports, `#...` imports and `@stackra/*` packages. It fails on any `node:` module outside `WORKER_NODE_BUILTINS`, and on any package of the new `WORKER_NODE_ONLY_PACKAGES` (`pg`, `ioredis`, `sharp`, ...), and it prints the import chain. Before, only gen's `nodejs_compat` flag kept these drivers working, and a later Node-only import would have failed only at run time.
  
  `WORKER_NODE_BUILTINS` is now the one `nodejs_compat` allow-list, linked to Cloudflare's Node.js compatibility page. It gains `node:timers/promises`. `workerDriverClosure` returns a row per driver: port, driver, runtimes, whether a Worker may load it, and whether its closure is clean, with each violation's chain. `stackra validate --repository --json` reports the rows as `workerDrivers`. `runtimeImportsOf` and `checkWorkerDriverClosure` are exported too. The `DriverOptions.runtimes` docs and the gen README name the check.
- Updated dependencies [4c69ecf]
- Updated dependencies [32bd94a]
  - @stackra/contracts@0.37.0

## 0.36.1

### Patch Changes

- @stackra/contracts@0.36.1

## 0.36.0

### Patch Changes

- @stackra/contracts@0.36.0

## 0.35.0

### Minor Changes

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
- Updated dependencies [31613c2]
  - @stackra/contracts@0.35.0

## 0.34.0

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/contracts@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0

## 0.32.0

### Patch Changes

- @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/contracts@0.31.0

## 0.30.0

### Minor Changes

- f6a087c: A record policy's method is found by the name of the `Permission` static behind the call's permission
  (`static readonly confirmByCode` → `confirmByCode()`), so a multi-word verb's method runs. `registerPermissions`
  records each key's static name in `PERMISSION_MEMBERS`. For one release the old lookup by the key's last segment
  (`confirm_by_code`) is still tried when the policy has no method of the static's name.

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0

## 0.29.0

### Patch Changes

- b4b6422: The container now builds `Container` itself, as gen's `CONTAINER_BUILT` already assumed: a class that injects
  `Container` (to read an optional binding at call time, such as `CallIsolation` in outbox's `PruneOutboxAction`,
  `MaintainChangeLogAction` and `WarehouseChangeSink`) gets the root container, at the root and inside a request scope.
  Before this, resolving such a class threw `UnboundTokenError: Nothing binds Container`, at boot for an exported
  singleton. A wiring's `deps` (bindings, replacements and drivers) also accept `Container`, whose private constructor
  made `deps: [Container]` a type error. Skip `@stackra/*` 0.28.0 in a host that uses data-maintenance or data-transfer; take 0.28.1.
- @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0

## 0.20.0

### Patch Changes

- a7b7e58: `@Replaces(Port)` now builds the replacement with its constructor dependencies: gen writes the replacement's
  constructor tokens on each `replaces` row (`deps`), and the container passes them, as it does for any driver. Before,
  the replacement was built with none and its injected fields were silently undefined.
- @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0

## 0.18.1

### Patch Changes

- @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- 896c8a3: The kind registry and the permission registry live on `globalThis` under `Symbol.for` keys, so two installed copies of
  `@stackra/container` (a React peer variant, or a second version) share them. A member that pins React for React Native
  got a second container copy beside `@stackra/console`'s, and `stackra gen` crashed with "`@str` may mark … AddCommand
  is of no kind".
- @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0

## 0.9.0

### Patch Changes

- f9c825d: gen binds Menu, Shortcut, Store, Bridge (request-scoped) and ExtensionPoint classes; a config override keeps its base's key. The container's binding kinds gain `shortcut` and `extension_point`.
- Updated dependencies [2e43c48]
  - @stackra/contracts@0.9.0

## 0.8.0

### Patch Changes

- 7dd35b3: A member's generated Vitest setup imports each generated schemas file statically and calls the new
  `markMemberSchemasLoaded()` from `@stackra/container/testing`, instead of awaiting `loadMemberSchemas()`. In a
  consumer, `@stackra/container` sits in node_modules, which Vitest leaves to Node, so the schemas loaded through Node:
  with no `#` imports-map fallback and no legacy decorators, every unit test failed at import (STA-2032).
- @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/contracts@0.6.1

## 0.6.0

### Patch Changes

- @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- @stackra/contracts@0.5.0

## 0.4.0

### Minor Changes

- c9cf778: Register `approval_condition` as a binding kind (STA-1724, ADR 0509).
- 1856ee0: Add the `Permissions` kind base, `registerPermissions`, `permissionKey`, `PERMISSION_REGISTRY` and the
  `PermissionRegistration` type, moved from `@stackra/iam` (STA-1890, ADR 0513), so a module can declare permissions
  without depending on iam.
- ca7d004: `PortRegistry`, an empty interface gen augments with the class of each port it registers drivers for. `DriverName<P>`
  keeps a hand-written `~key` brand first, then narrows an unbranded port to the names of the `PortRegistry` keys whose
  class instance is the same type (structural identity; identical unbranded ports give a wider union), and otherwise
  stays the union of every registered name.

### Patch Changes

- eccdaf0: The testing module binds a `MemoryLoggerFake` (exported from `./testing`) to `Logger` when the test overrides none
  and no registered wiring lists a Logger driver, so a driver that logs boots in a member that does not depend on
  `@stackra/logger`; its `lines` hold what was logged.
- ff56870: The container's missing-binding error now ends with a hint to run `stackra gen` first when a test hits it (gen's setup
  registers the member's wiring). The bundled rule and skills no longer say the v3 packages "do not ship yet", and the
  migrations skill says to write migrations by hand until `stackra db diff` exists (STA-1808).
- e219411: The events testing plugin connects only the listeners a testing app can build: one whose dependency nothing binds (a
  listener of a module the test did not boot, such as one needing `QueueService`) is skipped, and any other error
  building a listener still throws. The container throws a typed `UnboundTokenError` for a class nothing binds; its
  message is unchanged.
- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
  - @stackra/contracts@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/contracts@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0

## 0.1.0

### Minor Changes

- e7a388a: Add `Container.bindings()`, a read-only listing of what the container can build, by name, for tooling: token, scope
  (the binding module key, or a port's driver config key), lifetime and the class built. It never returns or builds an
  instance. Add the dev-only `./devtools` entry: `defineContainerDevtools(kit, container)` defines the
  `container.bindings` devtools tab, and `DevtoolsTabSink` is the kit's `defineTab` by shape, which every package's
  devtools entry takes so none depends on `@stackra/devtools-kit` (stackra-208, ADR 0246, ADR 0461).
- e0f2fc8: The testing module loads the member's generated schemas once per root on compile (`loadMemberSchemas`, on
  `@stackra/container/testing`), as the app boot does, so a test no longer fails with "X has no registered schema".
  Testing plugins can add their own compile steps through the extended `TestingPlugin` type.
- 1a7597c: Add the multi-binding: `container.getAll(Base)` and `DiscoveryService.getAll(Base)` return every class the booted
  modules bind or export that extends `Base`, in wiring order, so a module contributes to another module's extension
  point (a guard to a checkout gate) by binding a subclass. No new token type and no new wiring section (ADR 0457).
- 2787c1e: Add `@stackra/container`, the DI container and kind machinery of the programming model v3.1: the kind bases `Module`
  (both forms), `Service`, `Explorer` and `Driver(Port)`; `Lifetime` (codes and facet) and `@Replaces`; `Named<Port, "x">`
  with `named()`; `DriverName<Port>` over the `DriverRegistry` gen augments; `Container`, which boots generated wirings
  with no reflect-metadata, selects drivers by override, test choice, config or single candidate, and fails a boot without
  a driver with `UnresolvedPortError` (a plain `Error`); `DiscoveryService` and `createDecorator` (record-only decorators
  refused outside their kinds); `createKind`, `registerKind`, `kindOf` and `WithPartner` for kind packages; `./react`
  with `ContainerProvider` and `useContainer`; and `./testing` with `createTestingModule` (`.override`, `.useDrivers`,
  `.compile`, `TestingApp`), `registerWiring` and the `registerTestingPlugin` extension point.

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
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0

Written by Changesets on release; never edited by hand.
