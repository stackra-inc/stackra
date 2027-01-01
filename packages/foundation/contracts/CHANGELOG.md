# @stackra/contracts

## 0.39.0

No changes in this release.

## 0.38.0

### Minor Changes

- 7b479cf: `@stackra/vite-plugin` no longer installs `@stackra/runway` (STA-3931). It used runway for one type, `DevServerOptions`, which now lives in `@stackra/contracts`; `@stackra/runway/node` re-exports it, so existing imports keep working. Counted from the lockfile, the Vite plugin's production closure drops from 453 packages (15 workspace) to 395 (13 workspace); runway's is 67 (6 workspace), none of them runtime.
  
  - `DevServerOptions` moved from `@stackra/runway/node` to `@stackra/contracts`. Import it from `@stackra/contracts`; the runway re-export stays for one release.
  - A new guard beside the CLI's (STA-3917) counts the production install closures of `@stackra/runway` and `@stackra/vite-plugin` from `pnpm-lock.yaml` and fails when either holds a runtime package or grows past `TOOLING_INSTALL_BUDGETS`.
  
  ADR 0003 is amended (2026-12-09: developer tools never install a runtime package).

## 0.37.1

No changes in this release.

## 0.37.0

### Minor Changes

- 4c69ecf: `@stackra/cli` no longer installs the `@stackra/app` runtime (STA-3917, owner ruling "slim the cli"). `pnpm dlx @stackra/cli` used to pull in the app runtime and everything under it (CSP, cache, database, notifications' dependencies) for a handful of names. Counted from the lockfile, the CLI's production closure drops from 450 packages (66 workspace packages, 9 of them runtime) to 244 (19 workspace packages, none runtime).
  
  - The CLI signs dev tokens itself: `stackra dev`, `stackra dev token` and the console line of `stackra dev` use the CLI's own copy of the dev issuer's facts and signer. `@stackra/app` keeps the verifier; a parity test holds the two equal, and a CLI-made token is still checked against the app's `verifyCallToken`.
  - `EdgeKvPrefix` and the `EdgeKvWriter` port moved from `@stackra/app/contracts` to `@stackra/contracts`. `@stackra/app/contracts` re-exports both, so existing imports keep working, and a driver bound to the port resolves as before; the port's manifest key is now `contracts.EdgeKvWriter`. `@stackra/runway` no longer depends on `@stackra/app`.
  - A new CLI test counts `@stackra/cli`'s production dependency closure from `pnpm-lock.yaml` and fails when it holds a runtime package or grows past `CLI_INSTALL_BUDGET.packages`.
  
  ADR 0282 is amended (2026-12-09: the slim CLI).
- 32bd94a: The runtime now emits the series the service-level objectives read (STA-2854, ADR 0184 decisions 1 and 3). `Metrics.histogram` takes optional `HistogramOptions` (a unit and explicit bucket bounds), and `@stackra/contracts` exports `HTTP_SERVER_DURATION` (`http.server.request.duration`, seconds, the semantic-convention bounds). `OtlpMetricsDriver` buckets a histogram by the bounds its first recording advises and writes the advised `unit`, so Prometheus names it `http_server_request_duration_seconds`; unusable bounds fall back to the default. `serveGuardedCall` (`@stackra/app/server`) records every answered call in that histogram with `http.request.method`, `http.route` and `http.response.status_code` (429 for a rate-limited call, 500 for one that throws) when given `metrics`, and the generated HTTP adapter hands it the bound `Metrics`. `prometheusSloRules` adds a `SloIndicatorMissing` warning per objective (the series absent for 15 minutes) and `PrometheusAlertingRule` an optional `for`; burn rates are never scaled below 1, so a short window no longer opens a ticket for a service inside its budget. The integration fixtures run the pinned collector and Prometheus as binaries when `STACKRA_OTELCOL_BIN` and `STACKRA_PROMETHEUS_DIR` name them, and an end-to-end test proves served calls reach the rules through a real collector and Prometheus.

## 0.36.1

No changes in this release.

## 0.36.0

No changes in this release.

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

## 0.34.0

### Minor Changes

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
- 83f6a35: `defineService` takes an optional `encore.endpoints` section (`EncoreEndpointsDefinition`): `mode` is
  `EncoreEndpointMode.Raw` (the default) or `EncoreEndpointMode.Typed`, and a typed service may name the function that maps
  its Encore app's auth data to the call's actor (`actor: { from, name, keyFields? }`; `keyFields` names the auth-data
  fields that mark an API key, which a typed call refuses). Without the section nothing changes (STA-2934).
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

### Patch Changes

- 8a465a8: The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
  changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
  and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.
  
  `@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
  `stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
  keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
  defaults (the `figentra` profile and all four regions).
- 3c789d1: A query may now read with `POST` when its input travels as a body (a preview, a quote, a report run): `Query({ endpoint: { method: HttpMethod.Post, path } })` is accepted, and gen's `checkEndpoints` no longer refuses it as `endpoint_method_mismatch` (STA-2942, ADR 0294 amendment of 2026-11-30). It stays a query: it runs read-only with no Idempotency-Key claim, its MCP tool keeps the read-only hints, and gen writes its client as a `remoteQuery`, so `useQuery` caches it by its key and input and refetches it when invalidated, where it used to have to be an action read through a mutation. A query on `PUT`, `PATCH` or `DELETE`, and an action on `GET`, are still refused. `HttpMethod`'s docs say so.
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

- bf2c6ea: A product can ship its own `KeyProvider` driver. `@stackra/tenancy` declared a closed `DriverRegistry` entry for the
  port (`"ephemeral" | "kms"`), so a member's generated wiring that also names a product's driver failed with TS2717,
  and the shipped `TenantKeysConfig$` refused the name at config parse.
  
  - The `KeyProvider` port has no `~key` brand, and tenancy declares no registry entry for it: the member's generated
    wiring declares the names it has, as for identity's `AppApprovalChallenges`.
  - `TenantKeysConfig$.driver` takes any non-empty driver name (default `ephemeral`); the container refuses a name no
    driver has when it resolves the port.

## 0.33.0

### Minor Changes

- 93d63bb: Tenancy ships the per-tenant `KeyProvider` (ADR 0188 decision 2, amendment 2026-11-09). `TenantKeysConfig` (`tenancy.tenant_keys`) picks the driver: `ephemeral` (the default, random keys per tenant in memory, for dev and tests) or `kms`, which keeps each tenant's data keys wrapped by a regional AWS KMS key under the encryption context of tenant and key id, mints `k1` on a tenant's first seal, rotates to `k<n+1>` and never retires an old key, so data sealed earlier still opens. The wrapped keys live behind the new `TenantDataKeyStore` port: `memory`, or `postgres` in the append-only, tenant-owned `tenancy.tenant_data_keys` (row-level security on `tenant_id`), and each mint records `TenantDataKeyMinted`. Both drivers refuse a platform call: a tenant data key needs `withTenant`. Unwrapped keys are cached per tenant (`cacheSeconds`, `cacheTenants`). Contracts gives `KeyProvider` its driver key and exports `kmsKeyContext`.

### Patch Changes

- 93d63bb: `SignerConfig` has a `driver` field that picks the `Signer` driver: `ephemeral` by default, or `kms`. Before, no config field selected one, so a member that injected `Signer` (os audit) failed to boot with `UnresolvedPortError: ... its drivers are ephemeral, kms, and no config field selects one`, in production too.
  
  Production sets `driver: kms` with `kmsKeyId` in its runway values. `Signer` also declares its type-only port key (`contracts.Signer`), so `DriverName<Signer>` narrows to these two names.
  
  `SecretsConfig` is new: keyed `secrets` in this package, and exported with `SecretsConfig$` and `SecretsOptions`. Its `store` field picks the `SecretStore` driver: `memory` by default, or `aws_secrets_manager`. Nothing selected one before, and no runway environment sets one today, so `memory` keeps today's boots. A deployment that reads AWS Secrets Manager sets `store: aws_secrets_manager` in its runway values.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

### Minor Changes

- 17fafdd: A ninth actor kind, `ActorKind.ApiClient` (`api_client`): a tenant's server calling with an API key. An action or query
  declares `public: true` or `public: { scopes, publishable }` to answer one; every other operation refuses it, and so
  does a call without a key. `CallOptions.credential` carries the verified key (id, scopes, publishable, version pin) onto
  the descriptor with `descriptor.public` (the required scopes and whether only exact keys count: L3 and above, approval
  or step-up). iam's `AccessControl` checks an `api_client` call's scopes (`keyCovers`: exact keys, or selectors below
  L3); a publishable key calls a public write only when it opts in.
- 4ce80a2: An anonymous call acts in the tenant the edge Worker signed (`EdgeHeader.Scope`, ADR 0437): `EdgeHeaderGuard` records
  the scope once the signature and the request id verify, and `serveGuardedCall` gives it to the anonymous actor as its
  `scopeId`, its visitor id kept. A credential's tenant wins; a token or an API key whose tenant differs from the signed
  one is refused with the generic 403; no signed scope means no tenant. A signed scope that is not an `scp_` public id
  is refused (fail closed). `@stackra/contracts` adds `isPublicId(value, prefix)`, a type guard for a string in public id
  form.
- 8c17109: Two new ports, `IdempotencyRetentionSource` (how long an Idempotency-Key is kept) and `VersionSupportSource` (how many
  months an API version stays supported), so an operator's settings can set both without `@stackra/actions` or
  `@stackra/versioning` depending on `@stackra/settings`.
- ef49e63: The rate-limit step can read a scope's limits from settings, so an operator lowers them without a deploy. When a
  `RateLimitCapSource` (new port in `@stackra/contracts`) is bound, each area bucket number and each default action
  bucket is the lower of its own and the scope's cap; a cap never raises a limit, and a failed read fails the call.
  `@stackra/settings` ships the driver, `SettingsRateLimitCapSourceDriver`, over the new `RateLimitSettings` group
  (`rate_limit.<area>PerMinute`, `<area>Burst`, `actionPerScope`, `actionPerAddress`; `null` caps nothing). With no
  source bound, nothing changes.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

### Minor Changes

- a785356: The geospatial field kit on PostGIS (ADR 0314, STA-1432):
  
  - `@stackra/contracts`: the `GeoPolygon` and `GeoLine` types beside `GeoPoint`.
  - `@stackra/validation`: the `geoPoint()`, `geoPolygon()` and `geoLine()` schemas.
  - `@stackra/model`: the `GeoPointType`, `GeoPolygonType` and `GeoLineType` column types (EWKT in, `ST_AsGeoJSON` out).
  - `@stackra/database`: `t.point()`, `t.polygon()` and `t.line()` with default GiST indexes, the `areaCovers`,
    `withinMetresOf` and `intersectsArea` conditions, the `HasLocation` trait, and PostGIS in the PGlite memory driver
    and `db diff` when a member installs `@electric-sql/pglite-postgis`.
  - `@stackra/gen`: the `geo` kind, mapped to `geography(<shape>,4326)` columns, entity column types and the schemas.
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

## 0.20.0

No changes in this release.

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

### Patch Changes

- 58e3066: `actingScopeId(actor)` and `claimedScopeIds(actor)` move to `@stackra/contracts`: the one answer to which tenant a call acts
  in (an agent's own `scopeId`, else the tenant of the human it acts for; any other actor's own `scopeId`). Every place
  that read `actor.scopeId` as the call's tenant now reads it: the pipeline's `CallDescriptor.scopeId` and `ctx.scopeId`
  (so rate limits, meters, idempotency, query cache keys, approvals and audit entries follow), the queue's job actor and
  unique key, IAM's node lookup, the automation principal check, the access-log outbox sink's `scopeId` stamp, and
  `PostgresAuditTrailDriver`, which now records an agent with no tenant of its own in its human's tenant instead of
  skipping it. A platform agent and every other actor kind are unchanged.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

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

No changes in this release.

## 0.10.0

### Minor Changes

- e57b9a1: `stackra gen` writes an `env` section into `stackra.manifest.json` (ADR 0173 amendment 2026-11-04, STA-2104): one
  row per environment name the member's configuration classes declare (`Config({ env })` names and `@Secret` fields),
  with its kind (`secret`, `public`, `config`), type, rules, refused prefixes and environments; a service adds its
  hosted packages' rows, an app only their public rows, and each gets the Infisical path `/runtime/<member>`. `@Secret` takes an optional second
  argument, `{ refuse, environments }`, read by gen. `StackraManifest` types the section.

## 0.9.0

### Minor Changes

- 2e43c48: `StackraManifest` gains an optional `relay` section: a producer's public keys and the consumers it delivers to, per
  environment (ADR 0511, amendment of 2026-11-02, STA-1910). Gen writes it for a service that delivers events to another
  app; a consumer's inbox verifies deliveries with those keys.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.1

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

### Minor Changes

- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).
- f8fe5a5: Add `actorChainOverlaps(a, b)`, the one `onBehalfOf` chain check, and `actorsSharePerson(identity, a, b)`, which also
  treats two `usr_` ids of one human as one person (STA-1724, ADR 0509). `IdentityResolver` gains `personOf(usr)`, a
  non-abstract method that answers `null` until identity ships a person link; `actorsSharePerson` then falls back to a
  verified email or phone match, and lets an identity rejection propagate so callers refuse the vote.
  
  Add `AUDIT_HOT_RETENTION`, ADR 0212's thirteen months of hot audit retention as `Duration.days(397)` (the longest any thirteen
  consecutive calendar months can run), which the approval binding prune reads.
  
  Add the `ApprovalSettingsSource` port, the one settings read behind an approval condition's limited reader; `@stackra/settings` ships its driver.
- 1856ee0: Add `Risk` (the L0 to L4 scale) and `Permission` (`Permission.L0` to `L4`, `.system()`, `.restricted()`), moved from
  `@stackra/iam` (STA-1890, ADR 0513). Both stay dependency-free, so `@stackra/contracts` is still a leaf.

## 0.3.0

### Minor Changes

- 23e556c: Adds `DataClassification.Credential` (`credential`), the class of a provider secret: an OAuth token, a client secret, an API key (STA-1677, ADR 0494).

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.

## 0.2.0

### Minor Changes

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

## 0.1.0

### Minor Changes

- ae3d280: Add the `HealthIndicator`, `KeyProvider` and `FieldCipher` ports with `HealthStatus`, `HealthReport` and `DataKey`
  (owner decision 23, gaps R-27 and R-36). No drivers: a KMS `KeyProvider` and a `FieldCipher` driver come with their
  consumers.
- 703b40e: Add per-tenant and per-subject keys, signing and a principal's contact facts (ADR 0414, 0415, 0416):
  `AwsKmsKeyProviderDriver` serves a tenant's data keys unwrapped through AWS KMS with the tenant and key id as the
  encryption context, `wrapScopeKey` makes a new wrapped key, and `SubjectKeyProviderDriver` derives a key per data
  subject (HKDF over the subject's salt) so erasing one person crypto-shreds only them. The new `Signer` port signs with
  ES256 through `MemorySignerDriver` or `AwsKmsSignerDriver` (the private key stays in KMS), and `verifySignature`
  checks a signature offline. `IdentityResolver.principalOf` returns the whole `VerifiedPrincipal`, which now carries the
  verified `phone` and the `timeZone` beside `locale`; implementations must add the method. No SDK dependency: the host
  passes its KMS client (`AwsKmsApi`).
- 2787c1e: Add `@stackra/contracts`, the leaf vocabulary every Stackra package builds on: the `Port` and `Enum` kind bases
  (`Enum.of`, `Enum.values`, `Enum.meta`, `Enum.Value`), `Duration` as canonical ISO 8601 strings, the enums `ActorKind`,
  `ApiArea`, `DataClassification`, `HttpMethod`, `MigrationRunner`, `Realm`, `SortDirection`, `Target` and the one `Tone`
  with ADR 0303's five values, the ports `Clock`, `Logger` and `IdentityResolver`, the types `Actor`, `PublicId`,
  `Branded`, `Email`, `Url`, `Json`, `VerifiedPrincipal` and `StackraManifest`, `brand()`, and the four
  `stackra.config.ts` helpers `defineApp`, `defineService`, `definePackage` and `defineWorker`. No workspace dependency.
- f7a2d36: Add the `PrincipalDirectory` port (`supervisorOf(principalId, scope)`, for escalation to a person's supervisor) and
  `DataClassification.Regulated` (`regulated`: identifiers a regulator issues or governs, such as a tax registration
  number or a national id). Packages that list the classification codes by hand still name four; stackra-164 aligns them.
- a656add: Add the `Tracer` port with `TraceSpan` and `TraceAttributes`, and the `AesGcmFieldCipherDriver`,
  `MemoryKeyProviderDriver` and `NoopTracerDriver`.
- 914465a: One capability-gateway check (STA-1383): `@stackra/contracts` adds `capabilityGuard<M>()`, and payments and shipping
  bind it to their maps. Breaking renames: `@stackra/payments` `hasCapability` is `hasPaymentCapability` and its
  `CapabilityGateways` is `PaymentCapabilityGateways`; `@stackra/shipping` `hasCapability` is `hasCarrierCapability` and
  its `CapabilityGateways` is `CarrierCapabilityGateways`.
- a681685: `AssuranceLevel` and `MeterKind` have one home, `@stackra/contracts` (STA-1383). Breaking: `@stackra/actions/contracts`
  and `@stackra/identity` no longer export `AssuranceLevel`, and `@stackra/actions` and `@stackra/model` no longer export
  `MeterKind`; import both from `@stackra/contracts`. The codes are unchanged.
- 187afe3: `CatalogueRow` has one home, `@stackra/contracts` (STA-1383). Breaking: `@stackra/pricing` and `@stackra/entitlements`
  no longer export their identical copies; import `CatalogueRow` from `@stackra/contracts`.
- c34bf79: `GeoPoint` has one home, `@stackra/contracts`. Breaking: `@stackra/rules/contracts`, `@stackra/shipping/contracts` and
  `@stackra/i18n/contracts` no longer export their identical copies; import `GeoPoint` from `@stackra/contracts` (STA-1383).
- 02ceb7e: One `LocalizedText`, in `@stackra/contracts` (a read-only record of strings per BCP 47 tag) (STA-1383). Breaking:
  `@stackra/experience` and `@stackra/brand-kit/contracts` no longer export their copies; import `LocalizedText` from
  `@stackra/contracts`. A brand kit's `name` and `line` are `LocalizedText & { readonly en: string }` (English still
  required).
- 8c7a376: One public-id minter (STA-1380, ADR 0135). `@stackra/contracts` exports `mintPublicId(prefix, time?)`: the prefix and
  the lowercase Crockford base32 of a UUIDv7, in minting order within one process (also within one millisecond and when
  the clock steps back). `@stackra/model`'s `HasPublicId`, `@stackra/actions`' audit and usage events and
  `@stackra/outbox`'s writer all mint with it, so every `evt_` id has one form. The internal minters of actions (random
  lowercase), outbox (uppercase ULID) and model are removed. Ids already stored in the older forms keep working: the
  outbox's `evt_` check and the inbox's claim compare ids as strings.
- 2612a7e: One rounding vocabulary (STA-1383). Breaking: `Rounding` moves from `@stackra/money` to `@stackra/contracts` (same
  four codes, same order); import it from `@stackra/contracts`. `@stackra/support`'s `QuantityRounding` stays a
  dependency-free union and is documented, and type-tested in money, as the `down`, `up` and `half_up` subset of it.
- 150fa18: Add the one retry shape and formula: `RetryPolicy` (attempts, base, max, backoff, multiplier, jitter, retryOn), the
  `Backoff`, `Jitter` and `RetryOn` enums and `backoffDelay(policy, attempt)`. `Duration.parse` also reads the short form
  (`"200ms"`, `"30s"`, `"6h"`, `"1d"`). (stackra-223)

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
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- d19a3d5: `newEventId` is `mintPublicId("evt")` (STA-1385): bus event ids now share the lowercase, time-ordered UUIDv7 form of
  action and outbox ids. Older uppercase ids stay valid, since ids compare as strings. The `PublicId` docblock now names
  `mintPublicId` as the one minter.

Written by Changesets on release; never edited by hand.
