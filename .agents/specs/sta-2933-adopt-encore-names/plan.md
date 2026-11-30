# Implementation Plan: adopt and lock existing Encore resource names

**Spec**: `.agents/specs/sta-2933-adopt-encore-names/spec.md` · **Linear**: STA-2933 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2933-adopt-encore-names/spec.md`

## Summary

One function, `encoreResourcesOf`, lists every Encore resource of a service with its subject, class and name (derived
by `defaultEncoreName`, or adopted from `defineService({ encore })`) and `buildManifest` records it as the manifest's
`encore` section. The emitters read each name back through `encoreNameOf`, so the manifest and the app never disagree.
`checkEncoreNameLock`, called last by `checkIdentityLock`, locks the names like any identity, with `@Renamed(<old
name>)` as the way to accept a new resource. `paths.prefix` replaces `/<area>` as the root of derived routes.

## Technical Context

- **Language**: TypeScript (ESM), Node 24 (`mise.toml`)
- **Members**: packages/developer/gen, packages/foundation/contracts; services/example and services/health (manifests)
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); the golden fixtures (STA-1320)
- **Storage**: the committed `stackra.manifest.json`
- **Runtime target**: the gen compiler; the generated Encore app

## Key trade-off and research

- **Trade-off: lock and refuse, not keep silently.** Gen could keep emitting the locked name when the derived one
  changes. That hides a rename the author did not notice and leaves the config and the app disagreeing. It refuses
  instead, and the fix is explicit: adopt the old name, or `@Renamed` it to accept a new resource.
- **Trade-off: pair by class.** A renamed event or action changes the subject as well as the name; keyed by subject
  alone, the old row would look removed and the new one added. A lost and a gained row of one kind and one class are
  the same resource.
- **Trade-off: an adopted root replaces the area.** Academorix serves `/commerce/...`, `/people/...`; nesting under
  `/app` would still move every route. The root is explicit and recorded in the manifest.
- **Research**: Encore's name rules for each resource; Academorix's declarations (44 services, their databases, topics,
  subscriptions, CronJobs, keyspace patterns and route roots).

## Applicable standards

| Rule                                                   | How it is enforced                                    |
| ------------------------------------------------------ | ----------------------------------------------------- |
| One formula per identity (ADR 0294 decision 20)        | check: emitters call `encoreNameOf` only (unit tests) |
| Locked identities need `@Renamed` (ADR 0294 d22)       | check: `checkIdentityLock` in `stackra gen --check`   |
| Gen's frozen interface (STA-1320)                      | check: the golden fixtures                            |
| Tests beside their subjects in `__tests__/` (ADR 0022) | check: the repository layout in CI                    |
| One declaration per file (ADR 0305 rules 10 to 13)     | check: oxlint `stackra(one-declaration-per-file)`     |
| Changesets for publishable packages                    | check: changeset status in CI                         |

## Constitution Check

| Law                                   | Result | Note                                                 |
| ------------------------------------- | ------ | ---------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | gen imports contracts types only                     |
| Secrets (ADR 0009)                    | PASS   | none read or named                                   |
| Security                              | PASS   | no route loses a guard; a prefix only moves the path |
| HTTP and events                       | PASS   | routes and topics keep their guards and delivery     |
| Tenancy                               | N/A    | no tenant data                                       |
| Delegation                            | PASS   | not delegated                                        |
| Not built yet (ADR 0011)              | PASS   | no rejected or deferred technology used              |
| Test placement (ADR 0022)             | PASS   | every test in `__tests__/`                           |
| Versions and catalogs                 | PASS   | no dependency added                                  |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                    |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                            |
| Docs and ADRs                         | PASS   | gen README, AGENTS and the golden README updated     |

## Deploy modes

| Mode       | Behaviour                               |
| ---------- | --------------------------------------- |
| SaaS       | Encore provisions the locked names      |
| On-prem    | same names in the generated app         |
| Air-gapped | same; gen reads only the member's files |

## Correctness properties

- **P-001**: for every service, the names in `encore.resources` are exactly the names its generated Encore files declare — Validates: FR-001, FR-002
- **P-002**: with no adopted name, every generated Encore file equals `origin/main`'s — Validates: FR-002, NFR-001
- **P-003**: a changed locked name passes only with `@Renamed(<that name>)` on its class or as an event version bump — Validates: FR-003
- **P-004**: an adopted name is used only for a subject the service has, and only when Encore accepts it — Validates: FR-004
- **P-005**: with a prefix, every derived route starts with it and no derived route starts with `/<area>` — Validates: FR-005
- **P-006**: a bucket (and, once STA-2935 declares them, a keyspace) is a row of the same section, adopted, locked and named through `encoreNameOf` like every other kind — Validates: FR-006

## Architecture overview

```mermaid
flowchart TD
  config["stackra.config.ts defineService({ encore })"] --> facts["readMemberFacts → MemberIR.encore"]
  facts --> build["buildManifest"]
  build --> resources["encoreResourcesOf → manifest.encore"]
  resources --> emit["Encore emitters → encoreNameOf"]
  resources --> lock["checkIdentityLock → checkEncoreNameLock"]
  committed["committed stackra.manifest.json"] --> lock
```

## Components and responsibilities

Three components: the names and their section (C1), the lock (C2), and the emitters and routes that read the names
back (C3).

### C1 The names and their section

**Responsibility**: list, name and check every Encore resource of a service · **Location**: `packages/developer/gen/src/core`

```text
packages/developer/gen/src/core/
├── constants/encore-name-rules.constant.ts          (new)
├── constants/encore-path-prefix.constant.ts         (new)
├── functions/default-encore-name.function.ts        (new)
├── functions/encore-name-of.function.ts             (new)
├── functions/encore-resources-of.function.ts        (new)
├── functions/encore-subscriptions-of.function.ts    (new, from emit-encore-events)
├── functions/cron-jobs-of.function.ts               (new, from emit-encore-cron-jobs)
├── functions/integration-wire-names.function.ts     (new, from emit-encore-events)
├── functions/build-manifest.function.ts             (changed: the section, the prefix)
├── types/encore-subscription-plan.type.ts           (new)
├── types/encore-topic-source.type.ts                (new)
├── types/cron-job-row.type.ts                       (new)
└── types/member-ir.type.ts                          (changed: encore)
packages/foundation/contracts/src/core/types/
├── encore-names.type.ts                             (new)
├── encore-resource.type.ts                          (new)
├── service-definition.type.ts                       (changed: encore)
└── stackra-manifest.type.ts                         (changed: encore)
```

```ts
export function defaultEncoreName(kind: string, member: string, subject: string): string;
export function encoreNameOf(manifest: StackraManifest, kind: string, subject: string): string;
export function encoreResourcesOf(
  ir: MemberIR,
  manifest: StackraManifest,
): {
  readonly section?: NonNullable<StackraManifest["encore"]>;
  readonly errors: GenError[];
};
```

**Behaviour**: FR-001, FR-004, FR-006. **Failure modes**: the three refusal codes, nothing written.

### C2 The lock

**Responsibility**: refuse a changed Encore name · **Location**: `packages/developer/gen/src/core/functions`

```text
check-encore-name-lock.function.ts   (new)
check-identity-lock.function.ts      (changed: calls it last)
```

```ts
export function checkEncoreNameLock(
  previous: StackraManifest,
  next: StackraManifest,
  renames: ReadonlyMap<string, string>,
): GenError[];
```

**Behaviour**: FR-003. **Failure modes**: `identity_changed` with the adopt line and, for a class, `@Renamed`.

### C3 Emitters and routes

**Responsibility**: name from the manifest; root derived routes at the prefix · **Location**: `packages/developer/gen/src`

```text
core/functions/emit-encore-{service,database,events,queues,cron-jobs}.function.ts  (changed)
core/functions/derive-endpoint.function.ts                                          (changed: prefix)
core/functions/check-endpoints.function.ts                                          (changed: the adopted root)
core/functions/generate-member.function.ts                                          (changed: passes the manifest)
packages/developer/gen/src/node/functions/read-member-facts.function.ts             (changed: encore, encoreNotInline)
packages/developer/gen/src/node/functions/discover-member.function.ts               (changed: encore, encoreNotInline)
packages/developer/gen/__golden__/adopted-encore-names/                               (new fixture)
packages/developer/gen/__golden__/refusal-encore-name-changed/                        (new fixture)
packages/developer/gen/__golden__/refusal-encore-name-not-inline/                     (new fixture)
packages/developer/gen/__golden__/README.md                                           (changed: the fixtures)
packages/developer/gen/README.md                                                      (changed: adopted names)
packages/developer/gen/AGENTS.md                                                      (changed: adopted names)
services/example/stackra.manifest.json                                                (regenerated: encore section)
services/health/stackra.manifest.json                                                 (regenerated: encore section)
```

```ts
export function deriveEndpoint(request: {
  readonly key: string;
  readonly kind: "action" | "query";
  readonly inputFields: readonly string[];
  readonly actors?: readonly string[];
  readonly area?: string;
  readonly endpoint?: unknown;
  readonly prefix?: string;
}): Endpoint | undefined;
export function emitEncoreDatabase(
  ir: MemberIR,
  manifest?: StackraManifest,
): GeneratedFile | undefined;
export function emitEncoreService(
  ir: MemberIR,
  manifest?: StackraManifest,
): GeneratedFile | undefined;
```

**Behaviour**: FR-002, FR-005. **Failure modes**: none new.

## Files and folders

- `packages/foundation/contracts/src/core/types/encore-names.type.ts`, `encore-resource.type.ts` (new);
  `service-definition.type.ts`, `stackra-manifest.type.ts`, `src/core/index.ts` (changed)
- `packages/developer/gen/src/core/constants/encore-name-rules.constant.ts`, `encore-path-prefix.constant.ts` (new)
- `packages/developer/gen/src/core/functions/default-encore-name.function.ts`, `encore-name-of.function.ts`,
  `encore-resources-of.function.ts`, `encore-subscriptions-of.function.ts`, `cron-jobs-of.function.ts`,
  `integration-wire-names.function.ts`, `check-encore-name-lock.function.ts` (new)
- `packages/developer/gen/src/core/functions/build-manifest.function.ts`, `derive-endpoint.function.ts`,
  `check-endpoints.function.ts`, `check-identity-lock.function.ts`, `generate-member.function.ts`,
  `emit-encore-{service,database,events,queues,cron-jobs}.function.ts` (changed)
- `packages/developer/gen/src/core/types/encore-subscription-plan.type.ts`, `encore-topic-source.type.ts`,
  `cron-job-row.type.ts` (new); `member-ir.type.ts` (changed: `encore`, `encoreNotInline`)
- `packages/developer/gen/src/core/index.ts` (the new exports)
- `packages/developer/gen/src/node/functions/read-member-facts.function.ts`, `discover-member.function.ts`,
  `src/node/types/member-facts.type.ts` (changed)
- Tests beside each in `__tests__/`; `src/node/__tests__/adopted-encore-names.test.ts`, `golden.test.ts`
- Golden: `__golden__/adopted-encore-names/`, `refusal-encore-name-changed/`, `refusal-encore-name-not-inline/`
- Manifests: `services/example/stackra.manifest.json`, `services/health/stackra.manifest.json`
- Docs: gen `README.md`, `AGENTS.md`, `__golden__/README.md`; `.changeset/encore-adopted-names.md`

## Data models and migrations

none: the committed `stackra.manifest.json` gains an additive `encore` section; no database schema changes.

## Contracts

Additive only. `@stackra/contracts`: `ServiceDefinition.encore?: EncoreNames`, `EncoreNames`, `EncoreResource`,
`StackraManifest.encore?`. `@stackra/gen`: exports `defaultEncoreName`, `encoreNameOf`, `encoreResourcesOf`;
`deriveEndpoint` takes an optional `prefix`; `emitEncoreDatabase` and `emitEncoreService` take an optional manifest;
refusal codes `encore_name_unknown`, `encore_name_invalid`, `encore_name_collision`; `identity_changed` also covers
Encore names.

## Error handling

Every refusal carries a fix and writes nothing. `encore_name_unknown`: an adopted key for a subject the service has no
resource of. `encore_name_invalid`: a name Encore refuses, a map that is not one, a malformed path root, or an `encore`
value not written inline (a reference such as `encore: NAMES`, which gen cannot read without running the config; it is
carried as `encoreNotInline` and refused, never dropped, so a first conversion never falls back to derived names).
`encore_name_collision`: two resources of one kind on one name. `identity_changed`: a locked name changed without
`@Renamed` or an event version bump.

## Security and tenancy

none: names and route roots only; no guard, tenant or secret changes (see the Constitution Check).

## Testing strategy

- Unit: each new function; each emitter with an adopted name; the lock; the prefix in `deriveEndpoint` and
  `checkEndpoints`; `readMemberFacts`.
- Golden: `adopted-encore-names` (a conversion, compared with `legacy-encore.ts.golden` by
  `adopted-encore-names.test.ts`), `refusal-encore-name-changed` and `refusal-encore-name-not-inline`; every other fixture's Encore files unchanged.
- End to end: a demo app on this branch's tarballs in the stackra-demo container: lock refusal, then `encore run` on the
  adopted names.

## Rollout

A minor changeset for `@stackra/gen` and `@stackra/contracts` (versioned together). Existing services regenerate
their manifest once to record the `encore` section; derived names are unchanged, so no Encore resource moves.
