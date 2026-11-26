# AGENTS — @stackra/actions

Action, query, precondition, extension and interceptor kind bases, the fixed pipeline and the action testing helpers.
Member at `packages/application/actions` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305). Entries
`.`, `./contracts`, `./devtools`, `./node`, `./testing`.

## Where code goes

| You are writing…                        | It goes in…                                                    |
| --------------------------------------- | -------------------------------------------------------------- |
| A kind base                             | `src/core/bases/<name>.base.ts`                                |
| A function, a type, a constant, an enum | `src/core/{functions,types,constants,enums}/`                  |
| A refusal                               | `src/core/errors/<name>.error.ts`                              |
| A service or a driver                   | `src/core/services/`, `src/core/drivers/`                      |
| The configuration                       | `src/config/rate-limit.config.ts`, its shape in `core/schemas` |
| A port, an exchanged type or its enum   | `src/contracts/{ports,types,enums}/`                           |
| Anything that imports `node:`           | `src/node/`                                                    |
| A test helper                           | `src/testing/{functions,constants,types}/`                     |
| A test                                  | `__tests__/<name>.<kind>.test.ts` beside it                    |

## Entries and barrels

- `src/{core,contracts,node,testing}/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add
  every new public file to its barrel and to that entry's `index.test.ts`.
- The ports are exported from `./contracts` only, `AsyncContextStorageDriver` from `./node` only (ADR 0294 decision
  15). `./contracts` imports no other entry; `.` never imports `node:` (browser bundles import its enums).
- `./testing` registers the testing-module plugin when imported; `sideEffects` stays `false`.

## This package

- The pipeline order is fixed (ADR 0138 as amended): never reorder `ActionPipeline.steps`, never add a step outside
  `PipelineStage`. Permission fails closed; every other missing port skips its step or errors when the call needs it.
  Device order (ADR 0338 d1) wraps the steps like the audit, so any refusal settles a device's sequence; the offline cap
  belongs to the idempotency step and the `accepts` review to `handle` (inside the unit of work).
- A device id reaches `CallOptions.device` only after the transport matched it to the verified session's device; the
  pipeline never trusts the header alone. Spell no header name here: they are `DEVICE_ORDER` of `@stackra/clients`
  (which depends on this package). Device sequences are not contiguous: never compare with `last + 1`.
- A replica answer is the `ReplicaChanges` wire shape of `@stackra/query` (`rows`, `removed`, `cursor`, `asOf`,
  `full`); the cursor arrives as the query's `cursor` input. A replica's slice comes from the query's `handle` after
  it authorized it, never straight from input.
- Permission fails closed. Approval runs only when an `ApprovalGate` is bound; an action that declares
  `approval: true` fails closed without one, and so does one that declares `stepUp` without a `StepUpCheck`
  (STA-813, STA-814). Never make every pipeline bind a gate again: the iam, entitlements, queue and workflow
  pipelines bind none. The `LimitReservation`
  wraps the unit of work (reserve, then commit) and a successful call's audit entry is written inside it.
- Everything after the tenancy step runs inside `CallIsolation.run(actor, scope, work, { readOnly })` when one is
  bound (ADR 0495): an action writable, a query read-only, a proposal writable. The unit of work is a savepoint of
  that transaction, so anything that must wait for the real commit (`afterCommit` work, the `complete` of an
  idempotency store that cannot join transactions, the offline cap record, the read-your-writes mark) runs after
  `isolated(...)` returns, never inside it. The `complete` of a store that joins transactions (`joinsTransaction`,
  Postgres) is the opposite: it runs inside, after the interceptors, so the kept output commits with the writes; with no
  isolation bound the pipeline opens one `UnitOfWork` transaction around such a keyed call for the same reason. A store
  that cannot join is `extend`ed to the replay window as the last step before the commit (`confirmed`: after the
  interceptors inside an isolation, else last in the action's unit of work); a lost claim throws
  `IdempotencyKeyInProgressError` there and rolls the writes back. Never move that step after the commit or drop it:
  with the 15-minute lease (`IDEMPOTENCY_LEASE`) a Valkey or memory key would free itself after a crash that followed
  the commit, and the retry would write twice. After a commit the key is never released: a failed completion is
  logged (`IDEMPOTENCY_STORE_FAILED`), the caller still gets its output and the key stays held for the replay window.
  Every store write passes the claim's `holder` token (ADR 0495 note of 2026-11-26, STA-2797). A
  write a query's refusal needs (the rate-limit usage event) waits for the read-only transaction to end. Name no
  tenant here; the port takes the `Actor` and a `ScopeRef`.
  `propose` runs the steps up to validation and meters a draft; it never reaches approval or `handle`.
- `ctx.detach()` holds the call's isolation past its transaction for a stream or a long loop: each
  `detached.isolated(...)` is a new `CallIsolation.run` with the descriptor's actor and scope (never from input), so
  the isolation's checks run again per step. `DetachedCall` is frozen: never add a setter or a way to change its
  actor. `RequestContext.detached()` answers only inside `detached.run`, never in the call's own transaction.
  `detached.run` (and a step opened outside it) enters every `DETACHED_RUNS` wrapper (`./contracts`); a lower package
  registers one (the database leaves the call's committed transaction there). This package never imports it.
- The approval stage (ADR 0509) trusts the store for status and votes only: `verifyApproval` compares every other
  field with the owning service's `ApprovalBinding`, and an execution is built from the binding, never from the store
  or the event. A declared stage fails closed without its ports. Never update a binding, never take an assurance,
  actor or scope from the store, and never let a caller send an `approval:` key.
- `ApprovalExecutorListener` (`./node`) is the only thing that runs a granted request. Keep its order: trusted origin and the
  event's own tenant, the binding read in a read-only run as the tenant's system actor (never a platform read or
  `BYPASSRLS`), `ScopeOwnership`, the snapshot hash, `begin` (compare-and-set), then `ActionPipeline.execute` as the
  binding's actor in its own fresh run. The inbox's actor reaches no call. `settle` is a compare-and-set; only a
  non-retryable refusal other than `idempotency_key_reused` and `approval_consumed` settles `failed`, and an identity
  outage, any other error and an in-flight answer never do. `ApprovalOutcome` has `unknown` for a stuck request.
- An `ApprovalCondition` takes no constructor dependency: `needed(input, ctx, settings)` gets a reader limited to its
  static `reads`, over the `ApprovalSettingsSource` port of `@stackra/contracts` (driver `SettingsApprovalSourceDriver`
  in `@stackra/settings`). `reads` with no source bound refuses `approval_settings_unavailable`; never read it as "not
  needed".
- Approval, the live-configuration guard and meters decide nothing in code: the gate's rules, the environment and the
  usage quotas are data the drivers read. A `structural` action or a `meter` without its port bound is an error.
- A plan-sized area bucket comes from the bound `RateLimitBudget` (a value entitlement), never from code; its answer
  wins over `RateLimitConfig`, which stays the default when it answers `undefined` or none is bound.
- The area bucket key is (app, scope), never the actor alone; a rate-limit refusal always carries the refusing
  bucket's numbers (never its key) and, with an outbox bound, one `actions.rate_limited` usage event (STA-1477).
- An action with no `rateLimit` takes from `RateLimitConfig.actionDefault` (per scope, and per client address when
  the call has a client); its own `rateLimit` replaces both. The store gets the address's SHA-256, never the address
  (`CallClient` reaches no port) (STA-1588).
- A bound `RateLimitCapSource` (a scope's settings) only lowers a bucket: take the minimum of each number, never its
  value alone. A failed caps read fails the call.
- `StoresConfig` refuses the `memory` idempotency and rate-limit stores outside `dev` and `test`: the refusal is the
  config schema's, so boot fails before the first call. The environment is @stackra/config's (`StackraEnvironment`,
  `isDeployedEnvironment`, read by `readEnvironment` from `STACKRA_ENVIRONMENT` in the runtime only, STA-2844): never
  keep an environment list or reader here, map `environment` to anything else, add an opt-out, or move the check into
  the pipeline (STA-2798). Runway's `checkActionStores` reports the same before a deploy. The drivers reach the config
  from runway through gen's `#stackra/runway-config`; runway can never set `environment`.
- A bound `IdempotencyRetentionSource` sets the idempotency window, capped at `IDEMPOTENCY_TTL` (24 hours); an action's
  own shorter `idempotencyTtl` wins over it. A failed read fails the call.
- Never import `@stackra/iam`, `@stackra/workflow`, `@stackra/queue`, `@stackra/database` or `@stackra/tenancy`; they
  depend on this package and implement its ports.
- Identities are gen's: the runtime reads them from `registerActions`, never derives a module key or a permission.
- The current scope is `scope` (a `ScopeRef`) on `CallOptions`, `CallDescriptor` and the call context (ADR 0327
  decision 6). `scopeId` stays on the descriptor and the context only while iam, entitlements and workflow read it;
  never add another tenant field or option (R-59, ADR 0323): the cron option is `perScope`.
- `sandbox` and `client` on `CallOptions` come from the verified credential and the connection (or the edge's trusted
  forwarding header), never from input. The sandbox flag reaches the descriptor and the context; the client reaches
  `ctx.client` only: never put it on `CallDescriptor`, an audit entry or a log line (STA-1248).
- `origin` on `CallOptions` (a `CallOrigin`) comes from the verified credential, never from input; it rides on the
  descriptor (so the audit entry has it) and `ctx.origin`. A new `CallOriginKind` is an ADR change (ADR 0456).
- `consentSnapshot` on `CallOptions` is the `Stackra-Consent` header as sent, never trusted: only `ctx.consent()`
  reads it, through `ConsentCheck`, once per call. Consent is never a pipeline step and never refuses a call; a missing
  snapshot or an unbound check reads as refused with nothing granted (ADR 0472). Never log the snapshot.
- `requestCallOptions(request)` reads only the headers whose values the pipeline checks itself (`CALL_HEADERS`:
  Idempotency-Key, Stackra-Consent). Never add the actor, scope, device or origin to it: those come from the verified
  credential (ADR 0098).
- `ctx.publish(event)` is only for an integration event no model owns; a model's event is recorded on the model. It
  writes through `EventOutbox` at once, so it belongs in `handle` (inside the unit of work), never in `afterCommit`.
- A replica change reaches readers at its scope node or above it; only `cascade: true` also reaches the readers below
  (a recall). Never widen the default rule: a driver's read must keep both cases (ADR 0456 decision 3).
- The `Tracer` span wraps the whole call (`traced`), outside the audit and device order; its attributes follow ADR
  0147 decision 3 and carry ids and codes only, never input, output, the client or the consent snapshot. A refusal sets
  `outcome: "refused"` and never fails the span; only a bug does.
- `reads: "replica"` routes only a query's `handle` (inside the cache step) through `ReplicaReads`; an action never
  reads a replica. The window opens after the unit of work committed (never for a refusal or a replay), keyed by
  (scope, actor); `lastWriteAt` is caller-sent and may only keep reads on the primary, never move them off it.
  Where a query reads is `ReplicaReads.reads(query)` (configuration over the declaration, STA-1464); the pipeline asks
  only for a query, and the replica visit carries `maxLag` and the last write so the driver can still pick the primary.
- `QueryBudget` wraps only `handle` (inside the replica routing), never the steps around it; a driver may warn or, in
  strict mode, fail after `handle`, so the unit of work rolls back. `ctx.memo` answers live in the call's state only;
  never move them to a module or instance field, which would share answers across callers and scopes.
- `analytics` writes `AnalyticsTracked` only after `ctx.consent()` grants `analytics` (never on an unverified
  snapshot), only an `AnalyticsEvent`'s declared fields leave, and it never fails or refuses the call: a misfit is a
  warning. A success's event is in the unit of work like the meter; a refusal's after, like the audit.
- A raw-body query output is `rawBody(...)`; the transport keys on the `~raw` marker, never on the field names.
- The source keeps to erasable syntax: no parameter properties, no `#private` fields.
- Event ids come from `@stackra/contracts`' `mintPublicId("evt")`; never add a local minter (STA-1380).
- The query cache (ADR 0305 rule 31, STA-1445) is a step of the pipeline, never a facet or `ctx.cache`. Its key always
  starts `<Query>:<tenant>` (`queryCacheKey`), because `QueryCacheEvictorListener` forgets by exactly that prefix: change
  both together. Its entries live in the shared namespace (`SHARED_CACHE_CONTEXT`) so an event that names only the
  tenant reaches them; the key, never the namespace, isolates tenants, scope nodes and callers. `handle` runs in the
  call's own context. `CacheScope` names a scope, never a tenant (R-59): `Principal`, `Scope`, `Site`.
- A `per: CacheScope.Site` query reads no caller (gen's `site_cache_reads_caller`); a `per: CacheScope.Scope` query
  has an `expectScopeCacheSafe` test.

## Devtools

- `./devtools` is the dev-only devtools entry (ADR 0246 decision 4): `defineActionsDevtools(kit)` defines `actions.registry` on the kit, data only. No
  UI, no `@stackra-pro/*` import (ADR 0461: the panel UI is Pro, the data is free). Nothing in `.` or a production path
  imports `./devtools`.
- It takes the kit by shape, `DevtoolsTabSink` from `@stackra/container/devtools`, never `@stackra/devtools-kit`
  (the kit depends on container and events, so a dependency on it would close a cycle).
- Tab ids are dotted lowercase, `actions.*` first. A tab that carries inputs, payloads or personal data sets
  `sensitive: true`.
- ADR 0127 does not list `./devtools` among the allowed entries and gen's `entryOf` does not know it yet; the barrel
  is a hand-written stand-in until both are settled (see the stackra-208 hand-off).

## PII

| Data         | Where                                   | Handling                                                                     |
| ------------ | --------------------------------------- | ---------------------------------------------------------------------------- |
| Call input   | `fingerprintOf`, the idempotency store  | Hashed (SHA-256) for the fingerprint; the output is stored for 24 hours (or `idempotencyTtl`), never its `@ShownOnce` fields. |
| Audit fields | `ctx.audit(...)`, the `AuditTrail` port | Whatever the handler adds; never add a classified field. Stored by the port. |
| Client IP    | `ctx.client` (`CallClient`)             | Held for the call only; a handler that keeps it hashes or truncates it.      |
| Query output | the `Cache` port (`cache.ttl`)          | Kept for the query's `ttl` under a key per caller unless `per` widens it.    |
