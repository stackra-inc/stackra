# Implementation Plan: Encore emitters for the cache, secrets and buckets

**Spec**: `.agents/specs/sta-2935-encore-resource-emitters/spec.md` · **Linear**: STA-2935 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2935-encore-resource-emitters/spec.md`

## Summary

Three emitters write the Encore resources a service's drivers run on, each only when used: `emitEncoreCache` when
runway selects the `encore` cache driver, `emitEncoreSecrets` when it selects the `encore` secret store, and
`emitEncoreBuckets` for `.bucket.ts` classes. Each file hands closures over Encore's own methods to a `provide*`
function of the package that owns the port, and a new driver there runs on them, so no package imports `encore.dev`
(ADR 0124). The names are rows of STA-2933's `encore` section, adoptable and locked.

## Technical Context

- **Language**: TypeScript (ESM), Node 24 (`mise.toml`)
- **Members**: packages/developer/gen, packages/foundation/contracts, packages/runtime/cache, packages/foundation/config, packages/data/filesystem
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); the golden fixtures (STA-1320); Encore 1.58.8 in the stackra-demo container
- **Storage**: the committed `stackra.manifest.json`; Encore's cache cluster and object storage
- **Runtime target**: the gen compiler; the generated Encore app; the three drivers (node)

## Key trade-off and research

- **Trade-off: declared only when selected.** Declaring a cluster for every service with `@stackra/cache` would
  provision a Redis cluster per service, and declaring every secret would block deploys (Encore refuses unset
  declared secrets). Runway's per-environment config already names the driver, so gen reads it (`runwaySelects`).
- **Trade-off: closures, not resources, cross into packages.** Encore's parser refuses a resource handed around as a
  value (`invalid topic usage`, and its bucket twin) and `publicUrl` on a private bucket. The generated files call each
  method on the resource itself and pass closures; a private bucket's `publicUrl` throws.
- **Trade-off: cache sets in a set keyspace.** Encore cannot scan, so `forget` reads one index set, as with Valkey.
  Encore has no extend-only expiry: members carry their instant and the set's lifetime is written from its longest live
  member, read just before; a concurrent add can briefly shorten it, and the next add restores it.
- **Research**: `encore.dev@1.58.8` (`CacheCluster`, `StringKeyspace`, `StringSetKeyspace.with`, `CacheKeyExists`,
  `Bucket`, `secret`); Encore's docs on secrets; Academorix's two clusters, 113 keyspaces, 3 buckets and ~70 secrets.

## Applicable standards

| Rule                                                   | How it is enforced                                 |
| ------------------------------------------------------ | -------------------------------------------------- |
| No `encore.dev` in a package (ADR 0124)                | check: the rules that fail the build (AGENTS)      |
| One formula per identity (ADR 0294 decision 20)        | check: emitters name through `encoreNameOf` (unit) |
| Locked identities (ADR 0294 d22)                       | check: `checkEncoreNameLock` (unit)                |
| Gen's frozen interface (STA-1320)                      | check: the golden fixtures                         |
| Secrets by name, never a value (ADR 0173)              | check: canary tests in the secret store            |
| Tests beside their subjects in `__tests__/` (ADR 0022) | check: the repository layout in CI                 |
| Changesets for publishable packages                    | check: changeset status in CI                      |

## Constitution Check

| Law                                   | Result | Note                                                                 |
| ------------------------------------- | ------ | -------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | packages expose `provide*` hooks; only generated files import Encore |
| Secrets (ADR 0009, 0173)              | PASS   | names only; errors and values never surfaced                         |
| Security                              | PASS   | a private bucket never answers a public URL                          |
| HTTP and events                       | PASS   | unchanged                                                            |
| Tenancy                               | PASS   | cache keys keep their namespace (conformance test)                   |
| Delegation                            | PASS   | not delegated                                                        |
| Not built yet (ADR 0011)              | PASS   | Encore's own primitives only                                         |
| Test placement (ADR 0022)             | PASS   | every test in `__tests__/`                                           |
| Versions and catalogs                 | PASS   | no dependency added                                                  |
| Deploy modes (ADR 0076)               | PASS   | declared only where runway selects the Encore drivers                |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                            |
| Docs and ADRs                         | PASS   | READMEs and AGENTS of the five members                               |

## Deploy modes

| Mode       | Behaviour                                                      |
| ---------- | -------------------------------------------------------------- |
| SaaS       | Encore provisions the cluster and buckets; secrets from Encore |
| On-prem    | other drivers selected; nothing new declared                   |
| Air-gapped | same as on-prem                                                |

## Architecture overview

Gen reads runway's per-environment `config` (`runwaySelects`) and the service's `.bucket.ts` classes, records each
Encore resource in the manifest's `encore.resources` (adopted or derived, locked), and writes `cache.ts`, `secrets.ts`
and `buckets.ts` under `stackra-encore/<member>/`. Each file declares Encore's resources and hands closures over their
methods to a `provide*` hook of a runtime package, whose driver then runs on them; no package imports `encore.dev`.
Several services of one app share one cache cluster: one declares it (or the app's own code), the others reference it
with `CacheCluster.named`.

## Components and responsibilities

- `encoreResourcesOf`: the rows, adopted names, the cluster's locked policy or `declared`, and the refusals.
- `checkEncoreNameLock`: `identity_changed` for a changed name or cluster policy.
- `emitEncoreCache`, `emitEncoreSecrets`, `emitEncoreBuckets`: the generated files.
- `EncoreCacheDriver`, `EncoreSecretStoreDriver`, `ProvidedEncoreBucketDriver`: the runtime drivers.

## Files and folders

```text
packages/foundation/contracts/src/core/types/   encore-names, encore-resource, encore-cluster, encore-eviction-policy
packages/developer/gen/src/core/                emitters, names, rules, policies, lock check
packages/developer/gen/__golden__/              encore-resources, encore-shared-cluster
packages/runtime/cache/src/node/                the encore driver and its provide hook
packages/foundation/config/src/core/            the encore secret store
packages/data/filesystem/src/node/              the provided EncoreBucket driver
packages/foundation/config/AGENTS.md
packages/foundation/config/README.md
packages/foundation/contracts/src/core/index.ts
packages/runtime/cache/AGENTS.md
packages/runtime/cache/README.md
packages/runtime/cache/src/core/types/cache-driver-names.type.ts
services/example/stackra.manifest.json
services/health/stackra.manifest.json
ServiceDefinition.encore
StackraManifest.encore
packages/foundation/contracts/src/core/index.ts
packages/developer/gen/src/core/index.ts
packages/developer/gen/src/node/types/member-facts.type.ts
packages/developer/gen/src/core/functions/derive-endpoint.function.ts
packages/developer/gen/src/core/functions/check-endpoints.function.ts
packages/developer/gen/src/core/functions/emit-encore-service.function.ts
packages/developer/gen/src/core/functions/emit-encore-database.function.ts
packages/developer/gen/src/core/functions/emit-encore-events.function.ts
packages/developer/gen/src/core/functions/emit-encore-queues.function.ts
packages/developer/gen/src/core/functions/emit-encore-cron-jobs.function.ts
packages/developer/gen/src/core/functions/generate-member.function.ts
packages/developer/gen/src/core/functions/check-encore-name-lock.function.ts
packages/developer/gen/src/core/functions/check-identity-lock.function.ts
packages/developer/gen/__golden__/
EncoreNames.cluster
EncoreNames.secrets
packages/runtime/cache/src/core/constants/cache-drivers.constant.ts
encore.bucket
packages/data/filesystem/src/core/constants/filesystem-config-schema.constant.ts
packages/data/filesystem/src/core/schemas/filesystem-options.schema.ts
runway-selects.function.ts
uses-encore-cache.function.ts
encore-secret-names.function.ts
encore-buckets-of.function.ts
packages/runtime/cache/stackra.manifest.json
packages/foundation/config/stackra.manifest.json
packages/data/filesystem/stackra.manifest.json
packages/data/filesystem/AGENTS.md
packages/data/filesystem/README.md
packages/developer/gen/AGENTS.md
packages/developer/gen/README.md
packages/developer/gen/src/node/functions/discover-member.function.ts
packages/developer/gen/src/node/functions/read-member-facts.function.ts
packages/developer/gen/src/node/types/member-facts.type.ts
```

- `packages/developer/gen/src/core/functions/emit-encore-cache.function.ts`, `emit-encore-secrets.function.ts`, `emit-encore-buckets.function.ts`
- `packages/developer/gen/src/core/functions/encore-resources-of.function.ts`, `check-encore-name-lock.function.ts`
- `packages/developer/gen/src/core/constants/encore-eviction-policies.constant.ts`, `default-eviction-policy.constant.ts`
- `packages/foundation/contracts/src/core/types/encore-cluster.type.ts`, `encore-eviction-policy.type.ts`
- `packages/runtime/cache/src/node/drivers/encore-cache.driver.ts`

## Data models and migrations

none (no database table; the manifest's `encore.resources` rows gain `evictionPolicy` and `declared` on a cluster row)

## Contracts

- `EncoreNames.cluster?: EncoreCluster`, where `EncoreCluster` is `{ name, evictionPolicy: EncoreEvictionPolicy }` or `{ name, declared: "elsewhere" }`; `EncoreNames.keyspaces`, `buckets`, `secrets`.
- `EncoreResource.evictionPolicy?: string`, `EncoreResource.declared?: "elsewhere"`.
- `provideEncoreCache(EncoreCacheOperations)`, `provideEncoreSecrets`, `provideEncoreBuckets(EncoreBucketCalls)`: what the generated files call.
- Callers: gen's emitters only write them; services select the drivers in runway.

## Error handling

Refusals with a fix: `encore_name_unknown` (an adopted name for no resource), `encore_name_invalid` (a name Encore
refuses, a keyspace without exactly one `:key`, an adopted cluster without a policy or `declared: "elsewhere"`, a policy
Redis lacks), `encore_name_collision`, and `identity_changed` from `stackra gen --check` for a changed name or a changed
cluster policy. The drivers refuse to start before the generated file provides their calls.

## Security and tenancy

Secrets are names only; the store never surfaces a value or Encore's error text. A private bucket never answers a public
URL. Cache keys keep their namespace (conformance test). A `noeviction` cluster is never re-declared as a cache.

## Testing strategy

Unit tests beside each subject (emitters, resources, lock, drivers, interleaved set adds); golden fixtures
`encore-resources` and `encore-shared-cluster`; the Encore 1.58.8 parse-and-run proof below, with negative controls.

## Rollout

Additive: nothing changes until runway selects an Encore driver or a service declares a bucket. A service that adopted a
cluster on this unreleased branch rewrites `cluster: "<name>"` as `cluster: { name, evictionPolicy }`.

## Proof

On box 2, in the stackra-demo container, an Encore 1.58.8 app whose service is the `encore-resources` fixture's
generated `cache.ts`, `secrets.ts`, `buckets.ts`, `events.ts` and `broker-message.ts`, verbatim, plus a probe endpoint
running the branch's real drivers: `encore gen client` (the parse) exits 0; `encore run` answers the probe with both
secrets read, a cached value read, tag and key invalidation, `add` true then false, a file written, listed and read in
the private bucket, its public URL refused and the public bucket's URL given. The same parse with a bare topic in
`registerBrokerTopics([...])` fails with `invalid topic usage`, which is what the Window C report hit on an older release.

Shared cluster (review fixes, 30 Nov), same container and Encore 1.58.8: an app with the `encore-shared-cluster`
fixture's generated `shop/cache.ts` (`new CacheCluster("academorix", { evictionPolicy: "allkeys-lru" })`) and
`billing/cache.ts` (`CacheCluster.named("academorix")`) passes `encore check`, and under `encore run` each service puts,
reads and forgets by tag on the one cluster through the real driver (`{"read":"shop value","afterForget":true}`,
`{"read":"billing value","afterForget":true}`). The Academorix shape (the cluster declared in `lib/cache-cluster.ts`,
both services `CacheCluster.named`) passes too. Controls: both services declaring `new CacheCluster("academorix")`
fails with `cache cluster with this name already defined`, and `CacheCluster.named` with no declaration anywhere fails
with `resource not found`.

## Correctness properties

- **P-001**: a service selecting none of the Encore drivers and declaring no bucket gets no new file and no new row — Validates: NFR-001
- **P-002**: every name a new file declares is the one its `encore.resources` row records — Validates: FR-005
- **P-003**: no package imports `encore.dev`; every Encore call in a generated file is a method call on its resource — Validates: FR-004, FR-007
- **P-004**: a cache set lives at least as long as its longest live member, and a member past its instant is never a key to forget — Validates: FR-004
- **P-005**: the secret store never surfaces Encore's error or a value — Validates: FR-004
- **P-006**: a service gets `cache.ts`, `secrets.ts` or `buckets.ts` exactly when runway selects the driver or it declares a bucket, and every generated Encore file loads them first — Validates: FR-001, FR-002, FR-003, FR-006
- **P-007**: a cluster is declared with the eviction policy its manifest row locks (an adopted one never with an assumed policy), and declared once per app: every other service references it — Validates: FR-008
- **P-008**: whatever the order of concurrent adds, a set's last write is followed by a read that sees every member, so it never expires before its longest live member — Validates: FR-009
