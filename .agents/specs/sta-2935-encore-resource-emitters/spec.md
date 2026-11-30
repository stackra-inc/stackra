# Feature Specification: Encore emitters for the cache, secrets and buckets

**Feature Branch**: `figentra/sta-2935-encore-resource-emitters`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: leader (technical-only stop, under the owner's delegation)

**Linear**: STA-2935

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Window C of the production-readiness drive (item WC.6, blocker): Academorix production uses 113 cache
keyspaces on two Encore cache clusters, about 70 Encore secrets and 3 object-storage buckets. A Stackra service's
generated Encore app declared none of them, and no runtime driver could reach them, so a converted service could not
cache, read a secret or store a file on Encore. The report also said the pubsub emitter fails Encore's parser.

## Impact

- **Apps touched**: none
- **Services touched**: none (the derived output of every existing golden fixture and committed service manifest is unchanged)
- **Packages touched**: packages/developer/gen (three emitters, names, golden fixture, docs), packages/foundation/contracts (types), packages/runtime/cache (`encore` driver), packages/foundation/config (`encore` secret store), packages/data/filesystem (`provided` EncoreBucket driver, `encore.bucket` option)
- **Public contract change**: additive. `@stackra/contracts`: `EncoreNames.cluster` (an `EncoreCluster`: `{ name, evictionPolicy }` or `{ name, declared: "elsewhere" }`) and `EncoreNames.secrets`; new types `EncoreCluster` and `EncoreEvictionPolicy`; `EncoreResource.kind` gains `cluster` and `secret`, and a cluster row gains `evictionPolicy` (locked) or `declared: "elsewhere"`. `@stackra/gen`: new exports `emitEncoreCache`, `emitEncoreSecrets`, `emitEncoreBuckets`; new files `stackra-encore/<member>/cache.ts`, `secrets.ts`, `buckets.ts`; the derived keyspace name is now `<member>/<subject>/:key` (no keyspace was ever written before); the keyspace name rule takes exactly one `:key`. `@stackra/cache`: driver `encore` (`EncoreCacheDriver`, `provideEncoreCache`, `EncoreCacheOperations` from `./node`). `@stackra/config`: `SecretStore` driver `encore` (`EncoreSecretStoreDriver`, `provideEncoreSecrets`). `@stackra/filesystem`: `EncoreBucket` driver `provided` (`ProvidedEncoreBucketDriver`, `provideEncoreBuckets`, `EncoreBucketCalls` from `./node`) and the `encore.bucket` config option.
- **Cross-service events**: none
- **Tenancy and data**: protects data: an adopted cluster, keyspace, bucket or secret name keeps a converted service on the existing Redis keys, objects and secret values
- **Security and privacy**: secrets are handled by name only; the `encore` store never surfaces a value or Encore's error text; a private bucket never answers a public URL
- **Secrets**: names only. A service on the `encore` store declares one Encore `secret()` per `@Secret` name; values are set by a human (`encore secret set`) or synced by runway (ADR 0173)
- **ADR needed**: no (ADR 0124 and 0091 keep Encore generated and packages free of `encore.dev`; ADR 0150, 0465 and 0173 already define the cache, disk and secret ports; STA-2933 defines the names)
- **New dependencies**: none
- **Deploy modes**: same in all three (the resources are declared only where runway selects the Encore drivers)
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: packages/developer/gen/README.md, packages/developer/gen/AGENTS.md, packages/developer/gen/**golden**/README.md, packages/runtime/cache/README.md, packages/runtime/cache/AGENTS.md, packages/foundation/config/README.md, packages/foundation/config/AGENTS.md, packages/data/filesystem/README.md, packages/data/filesystem/AGENTS.md
- **Lane**: full
- **Change risk**: R2 (the generated Encore app and three runtime ports)

## Discovery

- **Current behaviour**: on the STA-2933 branch (built on `origin/main` a652bc60a) gen writes no `CacheCluster`,
  keyspace, `secret()` or `Bucket`. `@stackra/cache` has no driver for Encore's cache; `@stackra/config`'s `SecretStore`
  has `memory` and `aws_secrets_manager` only; `@stackra/filesystem`'s `encore_bucket` disk takes an `EncoreBucket`
  port no one binds ("gen's generated bucket driver must forward it", AGENTS) (SRC-001).
- **The pubsub report**: `events.ts` on `origin/main` already declares `BrokerMessage` locally (`broker-message.ts`) and
  registers each topic as `topic.ref<Publisher<BrokerMessage>>()`; both landed in 0.33.1 (e885a38a8, 11 Nov). Encore
  1.58.8 parses it; the old shape (a bare topic in `registerBrokerTopics([...])`) fails with `invalid topic usage`.
  The Window C report came from an older release (SRC-002).
- **Topology**: `generateMember` calls each Encore emitter; `encoreSetupImports` is what every generated Encore file
  imports first; `encoreResourcesOf` lists the resources the manifest locks (STA-2933) (SRC-003).
- **Dependencies**: runway's per-environment `config` values reach gen as `MemberIR.runwayConfig` (STA-2798) (SRC-004).
- **Ownership**: STA-2933 owns the names and the lock; STA-2932 the multi-member app (SRC-003).
- **Constraints already decided**: a package never imports `encore.dev` (ADR 0124); Encore refuses to deploy while a
  declared secret is unset (Encore docs, "Missing secrets") (SRC-005).

### Sources

- **SRC-001**: `packages/runtime/cache`, `packages/foundation/config`, `packages/data/filesystem` and gen's emitters on the STA-2933 branch (FR-001 to FR-004)
- **SRC-002**: `emit-encore-events.function.ts` and `emit-encore-broker-message.function.ts` on `origin/main`; `git log -S` of the ref line; the parse proof in this spec's plan (FR-007)
- **SRC-003**: `.agents/specs/sta-2933-adopt-encore-names/` and its code (FR-005, FR-006)
- **SRC-004**: `read-runway-config.function.ts` (STA-2798) (FR-001, FR-002)
- **SRC-005**: Encore's TypeScript docs (`/docs/ts/primitives/secrets`, `/docs/platform/deploy/troubleshooting`) and `encore.dev@1.58.8`'s `storage/cache`, `storage/objects` and `config/secrets` sources (FR-001 to FR-003)
- **SRC-006**: the review of WC.6 on 30 Nov (Academorix's two clusters in `services/lib/cache-cluster.ts`, the set-lifetime race) and Encore 1.58.8's `CacheCluster.named` (FR-008, FR-009)

## Glossary

- **Encore cache driver**: the `encore` driver of `@stackra/cache`'s `Cache` port, on the generated cluster and keyspaces.
- **Encore secret store**: the `encore` driver of `@stackra/config`'s `SecretStore` port, on the generated `secret()`s.
- **Provided bucket**: the `provided` driver of `@stackra/filesystem`'s `EncoreBucket` port, on a generated `Bucket`.

## User Scenarios & Testing

### User Story 1 - A service on Encore caches, reads secrets and stores files (Priority: P1)

An engineer selects the Encore drivers in runway; gen declares the cluster, keyspaces, secrets and buckets, and the
drivers run on them with no hand-written Encore code.

**Why this priority**: without it a converted service cannot cache, read a secret or store a file on Encore.

**Independent Test**: the `encore-resources` golden fixture and the parse-and-run proof (plan, Proof).

**Acceptance Scenarios**:

1. **Given** runway `config.cache.driver: encore`, **When** gen runs, **Then** `cache.ts` declares a `CacheCluster` and its entries and sets keyspaces, and `EncoreCacheDriver` puts, reads, forgets, forgets by tag and adds on them.
2. **Given** runway `config.secrets.store: encore` and `@Secret` fields, **When** gen runs, **Then** `secrets.ts` declares one `secret()` per name and `EncoreSecretStoreDriver` answers each value.
3. **Given** a public and a private `.bucket.ts`, **When** gen runs, **Then** `buckets.ts` declares a public and a private `Bucket`, and the `encore_bucket` disk writes and reads through the one `filesystem.encore.bucket` names.
4. **Given** a service with none of these, **When** gen runs, **Then** no new file is written and nothing else changes.

### User Story 2 - A converted service keeps its existing resources (Priority: P1)

The existing cluster, keyspaces, buckets and secret names are adopted, and locked like every Encore name.

**Why this priority**: a renamed bucket is empty and a renamed secret is unset in production.

**Independent Test**: `encore-resources-of.function.test.ts`, `check-encore-name-lock.function.test.ts` and the adopted names in the `encore-resources` fixture.

**Acceptance Scenarios**:

1. **Given** `defineService({ encore: { cluster, keyspaces, buckets, secrets } })`, **When** gen runs, **Then** the files declare those names and the manifest marks them `adopted`.
2. **Given** an adopted cluster or secret for a service not on the Encore cache or store, **When** gen runs, **Then** it refuses with `encore_name_unknown`.
3. **Given** a keyspace pattern without exactly one `:key`, or a secret name Encore refuses, **When** gen runs, **Then** it refuses with `encore_name_invalid`.
4. **Given** a locked cluster, keyspace or secret name that changes, **When** `stackra gen --check` runs, **Then** it fails with `identity_changed` and the fix adopts the old name.

### Edge Cases

- **EC-01**: a secret is declared only for the `encore` store, because Encore refuses a deploy with an unset declared secret.
- **EC-02**: a private bucket's `publicUrl` throws; Encore's parser refuses `publicUrl` on one.
- **EC-03**: an unset secret reads as missing locally (Encore answers `""`) and in the cloud (Encore throws); the error is dropped.
- **EC-04**: a cache set member past its instant, or written by something else, is ignored and dropped on the next add.
- **EC-05**: several buckets and no `filesystem.encore.bucket` is refused, naming the declared keys.
- **EC-06**: a service with buckets but no `@stackra/filesystem` only declares them.
- **EC-07**: an adopted cluster with no stated eviction policy is refused: gen would otherwise re-declare an existing `noeviction` cluster as `allkeys-lru` and Redis could evict counters and locks.
- **EC-08**: two services of one Encore app on one cluster: Encore refuses a second `new CacheCluster` of one name, so every service but the declaring one adopts it `declared: "elsewhere"` and references it with `CacheCluster.named`.
- **EC-09**: two concurrent adds to one cache set, the shorter entry written last: the set still lives as long as the longer entry, so `forgetTag` finds it.

## Requirements

### Functional Requirements

- **FR-001**: WHEN runway selects `config.cache.driver: encore` for an environment of a service, gen SHALL write `stackra-encore/<member>/cache.ts` declaring a `CacheCluster` and an entries `StringKeyspace` and sets `StringSetKeyspace`, handed to `provideEncoreCache`. Sources: SRC-001, SRC-004, SRC-005
- **FR-002**: WHEN runway selects `config.secrets.store: encore`, gen SHALL write `secrets.ts` declaring one top-level `secret()` per secret name of the manifest's `env` section, handed to `provideEncoreSecrets` by `@Secret` name. Sources: SRC-001, SRC-004, SRC-005
- **FR-003**: FOR a service with `.bucket.ts` classes gen SHALL write `buckets.ts` declaring one `Bucket` per class (public for the public visibility), handed to `provideEncoreBuckets` when the service declares `@stackra/filesystem`. Sources: SRC-001, SRC-005
- **FR-004**: `@stackra/cache`, `@stackra/config` and `@stackra/filesystem` SHALL ship drivers that run on the provided resources without importing `encore.dev`. Sources: SRC-001
- **FR-005**: THE cluster, keyspaces, buckets and secrets SHALL be rows of the manifest's `encore` section, named through `encoreNameOf`, adoptable through `defineService({ encore })` and locked. Sources: SRC-003
- **FR-006**: EVERY generated Encore file SHALL load these files first (`encoreSetupImports`). Sources: SRC-003
- **FR-007**: THE generated Encore files SHALL pass Encore's parser (pubsub included). Sources: SRC-002, SRC-005
- **FR-008**: AN adopted cluster SHALL state its eviction policy or `declared: "elsewhere"`; gen SHALL declare it with that policy (or reference it with `CacheCluster.named`), and lock the policy on its manifest row so a change fails `stackra gen --check` with `identity_changed`. Sources: SRC-005, SRC-006
- **FR-009**: THE `encore` cache driver SHALL never leave a set expiring before its longest live member, under concurrent adds. Sources: SRC-006

### Non-functional Requirements

- **NFR-001**: A service selecting none of these SHALL get byte-identical output (the existing golden fixtures do not change). Sources: SRC-001

### Key Entities

- **EncoreCacheOperations**, **EncoreBucketCalls**: the closures the generated files hand the drivers.

## Acceptance criteria

- **AC-001**: WHEN the `encore-resources` fixture is generated THE app SHALL declare the cluster, both keyspaces, both secrets and both buckets, with the adopted names where adopted.
- **AC-002**: WHEN Encore 1.58.8 parses those files verbatim THE parse SHALL pass, and `encore run` SHALL serve the drivers on them.
- **AC-003**: IF an adopted cluster or secret has no resource, or a name breaks Encore's rule THEN THE gen SHALL refuse it.
- **AC-004**: WHEN a locked cluster, keyspace or secret name changes THE check SHALL fail with `identity_changed`.
- **AC-005**: WHEN the existing golden fixtures are generated THE output SHALL be unchanged.
- **AC-006**: WHEN two services adopt one cluster, one declaring it and one `declared: "elsewhere"`, THE app SHALL pass Encore's parser and both SHALL cache on it (the `encore-shared-cluster` fixture and the proof).
- **AC-007**: WHEN an adopted `noeviction` cluster is generated THE file SHALL declare it `noeviction`, and WHEN its locked policy changes THE check SHALL fail.

## Success Criteria

- **SC-001**: a real Encore run reads both secrets, caches and invalidates through the Encore cluster, and writes and reads a file in the private bucket — verified by: e2e (`encore run` in the stackra-demo container on box 2)
- **SC-002**: the tests fail when an emitter, a setup import, the secrets gate, the keyspace rule, the private `publicUrl`, the set lifetime, the dead-member filter, the secret error drop or the bucket choice is removed — verified by: unit (revert check)

## Out of scope

- Routing each media bucket to its own Encore bucket: `@stackra/media` stores every bucket on the one `FileSystem` disk (ADR 0465); the disk runs on the bucket `filesystem.encore.bucket` names.
- Generating the multi-member app itself (STA-2932): one Encore app over several members, and a per-member slot for the `encore` cache driver's keyspace calls (today `provideEncoreCache` keeps one slot per process, so two members in one process would share the last one provided). Sharing one cluster between services is in scope (FR-008).
- Academorix's keyspaces that are not caches (idempotency keys, sign-up rate limits, one-time codes on `IntKeyspace` increments and the `noeviction` `academorix-strict` cluster): the `Cache` port has no counter, so they need either a Stackra counter/lock port on the strict cluster or a passthrough that keeps the app's own keyspaces. That is a CTO ruling, tracked as STA-2949 (which also owns the per-member provide slot); until it lands, WC.6 hosts Academorix's buckets, secrets and cache-port caches, not its counters.
- Academorix's typed cache keyspaces: they move onto the `Cache` port; only the cluster and Stackra's two keyspaces are declared.

## Assumptions

- Encore's rules: a basic keyspace's key pattern has exactly one `:key`; secret names are identifiers; cluster and bucket names are kebab-case.

## Status history

- 2026-11-30 · — → Draft · spec author · written from the branch's diff and the item text
- 2026-11-30 · Draft → Clarified · spec author · secrets gated on the `encore` store (Encore refuses unset declared secrets); pubsub already fixed on main
- 2026-11-30 → Planned (plan.md) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built on the branch, tasks ticked)
- 2026-11-30 · Implementing → Implementing · review fixes: adopted cluster policy locked, shared cluster via `declared: "elsewhere"`, set-lifetime race fixed (FR-008, FR-009; T013 to T016)
