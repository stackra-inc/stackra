# Implementation Plan: Keep an app's own Encore keyspaces beside the generated cache

**Spec**: `.agents/specs/sta-2949-encore-app-keyspaces/spec.md` · **Linear**: STA-2949 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2949-encore-app-keyspaces/spec.md`

## Summary

`EncoreNames.keyspaces` takes, under any subject but the generated two, an `EncoreAppKeyspace`
(`{ name, cluster, declared: "elsewhere" }`). `encoreResourcesOf` adds it as a locked row with its cluster and checks
it; the collision check keys keyspaces by cluster; `checkEncoreNameLock` adopts it back declared elsewhere. No emitter
reads these rows. `provideEncoreCache` keys its slot by member and `EncoreCacheDriver` picks its member by
`cache.encore.member`, or the only one provided.

## Key trade-off

- **Passthrough, not a port.** The ruling keeps the app's keyspaces in its own code for launch; gen only records them,
  so a rename fails the lock and a stray refusal never blocks a conversion.
- **Cluster not locked.** Moving codes onto a `noeviction` cluster is the planned follow-up; a moved keyspace starts
  empty there, which is acceptable for short-lived codes.
- **Member chosen by config.** The driver cannot see its member; a one-member process needs nothing, and several
  members name theirs with `cache.encore.member` (the multi-member target writes it, STA-2932).

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/foundation/contracts`, `packages/developer/gen`, `packages/runtime/cache`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022) and gen's golden fixtures
- **Storage**: none new; the app's keyspaces stay on the clusters it declares
- **Runtime target**: node

## Constitution Check

| Law                                   | Result | Note                                                           |
| ------------------------------------- | ------ | -------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import; a package never imports `encore.dev` (ADR 0124) |
| Secrets (ADR 0009)                    | PASS   | none read                                                      |
| Security                              | PASS   | no key, code or counter is moved or dropped                    |
| HTTP and events                       | PASS   | unchanged                                                      |
| Tenancy                               | PASS   | key patterns unchanged                                         |
| Delegation                            | PASS   | one session, one branch                                        |
| Not built yet (ADR 0011)              | PASS   | the counter and lock port stays out of scope                   |
| Test placement (ADR 0022)             | PASS   | tests beside the changed files                                 |
| Versions and catalogs                 | PASS   | no dependency added                                            |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                                                |
| Licence tier (ADR 0077)               | PASS   | free                                                           |
| Docs and ADRs                         | PASS   | gen and cache README and AGENTS rows, changeset                |

## Deploy modes

| Mode       | Behaviour |
| ---------- | --------- |
| SaaS       | same      |
| On-prem    | same      |
| Air-gapped | same      |

## Correctness properties

- **P-001**: for every app keyspace declared elsewhere, the manifest holds one locked row with its cluster and no emitter declares or renames it — Validates: FR-001
- **P-002**: for every app keyspace on a generated subject, not declared elsewhere, or with a refused pattern or cluster, gen refuses with `encore_name_invalid`; two keyspaces with one pattern on one cluster are `encore_name_collision` — Validates: FR-002
- **P-003**: for every locked app keyspace, a changed key pattern fails the lock and a changed cluster passes it — Validates: FR-003
- **P-004**: for every process, each member's `encore` driver writes only to the calls its own member provided, and several members with none named are refused — Validates: FR-004
- **P-005**: for every generated `cache.ts`, `provideEncoreCache` receives the service's member key — Validates: FR-005

## Architecture overview

`defineService({ encore: { keyspaces } })` → `encoreResourcesOf` (rows, refusals, per-cluster collisions) → the
manifest and `checkEncoreNameLock` (pattern locked, cluster free) → `emitEncoreCache` (only the two generated
keyspaces; passes the member key) → at run time `provideEncoreCache(member, operations)` fills one slot per member and
`EncoreCacheDriver` reads the slot of `cache.encore.member`, or of the only member provided.

## Components and responsibilities

- `EncoreAppKeyspace`, `EncoreNames`, `EncoreResource` (contracts): the declared shape and the manifest row's cluster.
- `encoreResourcesOf` and the `app keyspace` name rule (gen): rows, refusals and collisions.
- `checkEncoreNameLock` (gen): the lock and its adopt fix.
- `emitEncoreCache` (gen): the member key in `cache.ts`.
- `provideEncoreCache`, `ENCORE_CACHE`, `EncoreCacheDriver`, the `cache.encore.member` option (cache): one slot per member.

## Files and folders

```text
packages/foundation/contracts/src/core/
├── index.ts
└── types/
    ├── encore-app-keyspace.type.ts
    ├── encore-names.type.ts
    └── encore-resource.type.ts
packages/developer/gen/
├── AGENTS.md
├── README.md
├── __golden__/encore-resources/expected/services/shop/stackra-encore/shop/cache.ts.golden
├── __golden__/encore-shared-cluster/expected/services/billing/stackra-encore/billing/cache.ts.golden
├── __golden__/encore-shared-cluster/expected/services/shop/stackra-encore/shop/cache.ts.golden
└── src/core/
    ├── constants/encore-name-rules.constant.ts
    └── functions/
        ├── check-encore-name-lock.function.ts
        ├── emit-encore-cache.function.ts
        ├── encore-resources-of.function.ts
        └── __tests__/
            ├── check-encore-name-lock.function.test.ts
            ├── emit-encore-cache.function.test.ts
            └── encore-resources-of.function.test.ts
packages/runtime/cache/
├── AGENTS.md
├── README.md
└── src/
    ├── contracts/ports/__tests__/cache-namespace.conformance.test.ts
    ├── core/constants/cache-config-schema.constant.ts
    ├── core/schemas/cache-options.schema.ts
    ├── core/schemas/__tests__/cache-options.schema.test.ts
    └── node/
        ├── constants/encore-cache.constant.ts
        ├── drivers/encore-cache.driver.ts
        ├── drivers/__tests__/encore-cache.driver.test.ts
        └── functions/provide-encore-cache.function.ts
.changeset/encore-app-keyspaces.md
```

## Data models and migrations

none

## Contracts

Additive in `@stackra/contracts`: `EncoreAppKeyspace`; an `EncoreNames.keyspaces` value may be one;
`EncoreResource.cluster`. `@stackra/cache`: `provideEncoreCache(member, operations)` takes the member key (its only
caller is the generated `cache.ts`); new option `cache.encore.member`.

## Error handling

`encore_name_invalid` and `encore_name_collision` name the keyspace and the rule; `identity_changed` carries a fix that
adopts it declared elsewhere. The driver's refusal names `cache.encore.member`.

## Security and tenancy

Key patterns are locked, so no counter, idempotency key or one-time code is orphaned by a rename. Two members never
share a slot, so one member's entries never land in another's keyspaces.

## Testing strategy

- AC-001: the parse proof below.
- AC-002, AC-003, AC-004: `encore-resources-of.function.test.ts`.
- AC-005: `check-encore-name-lock.function.test.ts`.
- AC-006, AC-007: `encore-cache.driver.test.ts`, `cache-options.schema.test.ts`, `cache-namespace.conformance.test.ts`.
- AC-008: `emit-encore-cache.function.test.ts` and the `cache.ts` goldens.

## Proof

One `encore parse`-level check on box 2: an app with `services/lib/clusters.ts` declaring both clusters and an
`IntKeyspace` on each, and a service whose generated `cache.ts` references the evicting cluster with
`CacheCluster.named` (see the PR description for the result).

## Rollout

Changesets for `@stackra/contracts`, `@stackra/gen` and `@stackra/cache`; a service picks the member key up on its
next `stackra gen`. Stacked on STA-2935.

## Delegation and risk plan

One session, one branch stacked on `figentra/sta-2935-encore-resource-emitters`. R2: the generated Encore app's cache
file and a runtime driver.

## ADRs

ADR 0124 (Encore stays generated); STA-2933 and STA-2935 for the names and cluster sharing.

## Docs

`packages/developer/gen/README.md`, `packages/developer/gen/AGENTS.md`, `packages/runtime/cache/README.md`,
`packages/runtime/cache/AGENTS.md`, one changeset.

## Complexity tracking

none
