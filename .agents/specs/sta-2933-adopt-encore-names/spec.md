# Feature Specification: adopt and lock existing Encore resource names

**Feature Branch**: `figentra/sta-2933-adopt-encore-names`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: leader (technical-only stop, under the owner's delegation)

**Linear**: STA-2933

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Window C of the production-readiness drive (item WC.2, CTO priority 2): Academorix production runs 44
databases, 130 topics, 290 subscriptions, 121 CronJobs, 113 cache keyspaces and 3 buckets on Encore. Converted to
Stackra, every name was derived anew (service and database `stackra_example`, topics `stackra-example-event-*`, routes
under `/app/...`), so a converted database would come up empty and a topic would lose its subscribers. A declaration's
Encore name must be locked in the manifest, a change must need `@Renamed`, a converted service must be able to declare
the existing names, and its routes must not have to live under `/app/*`.

## Impact

- **Apps touched**: none
- **Services touched**: services/example and services/health (committed manifests regenerated: an `encore` section)
- **Packages touched**: packages/foundation/contracts (types), packages/developer/gen (manifest section, lock, emitters, endpoint root, golden fixtures, docs)
- **Public contract change**: additive. `@stackra/contracts`: `ServiceDefinition.encore?: EncoreNames`, new types `EncoreNames` and `EncoreResource`, `StackraManifest.encore?`. `@stackra/gen`: new exports `defaultEncoreName`, `encoreNameOf`, `encoreResourcesOf`; `deriveEndpoint` takes an optional `prefix`; `emitEncoreDatabase` and `emitEncoreService` take an optional manifest; a service manifest gains `encore.resources` (and `encore.paths`); new refusal codes `encore_name_unknown`, `encore_name_invalid`, `encore_name_collision`; `identity_changed` now also covers Encore names. Derived names are unchanged.
- **Cross-service events**: none (topic and subscription names of existing services stay as derived)
- **Tenancy and data**: protects data: a locked database name keeps a service on its existing database
- **Security and privacy**: none
- **Secrets**: none
- **ADR needed**: no (ADR 0294 decisions 20 and 22 already lock identities with `@Renamed`; this applies them to Encore names; ADR 0091 keeps Encore generated)
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: packages/developer/gen/README.md, packages/developer/gen/AGENTS.md, packages/developer/gen/**golden**/README.md
- **Lane**: full
- **Change risk**: R2 (gen's manifest contract and the Encore names of every service)

## Discovery

- **Current behaviour**: on `origin/main` (a652bc60a) each Encore emitter spells its own name: `emitEncoreService`
  the member key, `emitEncoreDatabase` `snakeCase(member)`, `emitEncoreEvents` `<member>-event-<wire>`,
  `<member>-relay` and `<member>-<wire>`, `emitEncoreQueues` `<member>-queue-<queue>`, `emitEncoreCronJobs`
  `cronJobId(key)`. None is recorded in the manifest, so nothing locks it, and there is no way to name an existing
  resource (SRC-001).
- **Topology**: `buildManifest` writes the committed `stackra.manifest.json`; `checkIdentityLock` compares it with the
  derived one in `generateMember` (`stackra gen --check`); `deriveEndpoint` roots every derived route at `/<area>`
  and `checkEndpoints` refuses a route outside it (SRC-002).
- **Dependencies**: `defineService` in `stackra.config.ts` is read as static data by `readMemberFacts` (SRC-003).
- **Ownership**: STA-2935 writes the keyspace and bucket emitters; STA-2932 the multi-member app target (SRC-004).
- **Constraints already decided**: ADR 0294 decisions 20 (one formula per identity) and 22 (the manifest lock and
  `@Renamed`); ADR 0305 rule 5 (an event version bump is a new event); ADR 0091 (Encore is generated) (SRC-002).

### Sources

- **SRC-001**: `packages/developer/gen/src/core/functions/emit-encore-*.function.ts` on `origin/main` (FR-001, FR-002)
- **SRC-002**: `check-identity-lock.function.ts`, `derive-endpoint.function.ts`, `check-endpoints.function.ts` and ADR 0294 on `origin/main` (FR-003, FR-005)
- **SRC-003**: `read-member-facts.function.ts` and `service-definition.type.ts` on `origin/main` (FR-004)
- **SRC-004**: the item text (WC.2), STA-2933 and the Window C issues STA-2932 to STA-2938 (FR-001, FR-006)
- **SRC-005**: Academorix's Encore declarations (`new Service`, `new SQLDatabase`, `new Topic`, `new Subscription`, `new CronJob`, `new Bucket`, keyspace patterns, route roots such as `/commerce` and `/people`) (FR-004, FR-005)

## Glossary

- **Encore resource**: what an Encore app provisions by name: a service, a SQL database, a Pub/Sub topic or subscription, a CronJob, a cache keyspace, an object bucket.
- **Subject**: what a resource is the resource of: `service`, `database`, a wire name, `relay <wire name>`, `queue.<name>`, a locked action key, `scheduler-schedules`, a bucket key.
- **Adopted name**: a name written in `defineService({ encore })`, kept instead of the derived one.

## User Scenarios & Testing

### User Story 1 - A converted service keeps its existing names and routes (Priority: P1)

An engineer converting an existing Encore service to Stackra declares the names the running app uses; the generated
app declares exactly those, so Encore keeps the same database, topics, subscriptions and CronJobs, and the routes stay
where clients call them.

**Why this priority**: without it a converted service comes up on an empty database and drops its messages.

**Independent Test**: `src/node/__tests__/adopted-encore-names.test.ts` over the `adopted-encore-names` golden fixture.

**Acceptance Scenarios**:

1. **Given** a hand-written app declaring service `orders`, database `orders`, topic `order-paid`, subscription `ship-on-order-paid`, CronJob `orders-schedules` and `PUT /shop/orders/:orderId/cancel`, **When** the service is converted with those names adopted, **Then** the generated app declares the same names and route, and nothing else.
2. **Given** an adopted key that names no resource of the service, **When** gen runs, **Then** it refuses with `encore_name_unknown` and writes nothing.
3. **Given** `defineService({ encore: NAMES })`, a reference gen cannot read, on a first conversion, **When** gen runs, **Then** it refuses with `encore_name_invalid` and writes nothing (never the derived names).

### User Story 2 - A name, once generated, does not drift (Priority: P1)

A developer who renames a member, an event or an action is stopped before the rename silently renames an Encore
resource.

**Why this priority**: a renamed database is a new, empty database in production.

**Independent Test**: `check-encore-name-lock.function.test.ts` and the `refusal-encore-name-changed` golden fixture.

**Acceptance Scenarios**:

1. **Given** a committed manifest that locked database `orders`, **When** the service now derives `shop`, **Then** `stackra gen --check` fails with `identity_changed`, and the fix names the adopt line and `@Renamed("orders")`.
2. **Given** that change and `@Renamed("orders")` on the declaring class, **When** gen runs, **Then** it passes.
3. **Given** an event renamed (its wire name changed, same class), **When** gen runs, **Then** its topic's change fails unless the old name is adopted; a version bump passes.

### Edge Cases

- **EC-01**: a resource without a class (the stored schedules' tick) can only be adopted; its refusal names no `@Renamed`.
- **EC-02**: two subscriptions may share a name on different topics (the relay's); on one topic they collide.
- **EC-03**: a manifest without an `encore` section (a package's, or one written before this change) locks nothing.
- **EC-04**: a written `endpoint` override is kept as written; it may sit under the adopted root or its area.
- **EC-05**: `encore` written as a reference (`encore: NAMES`) rather than inline is refused (`encore_name_invalid`); without it, a first conversion has no locked section to catch the derived names.
- **EC-06**: a `defineService` argument that is not static data (a shorthand `{ encore }`, a spread, a call, `defineService(CONFIG)`, no `export default defineService(` call gen can find) or an adopted name written as a reference (`database: shopDb`) is refused on the `defineService` subject (`encore_name_invalid`); reading it as `{}` would derive fresh names on a first conversion.

## Requirements

### Functional Requirements

- **FR-001**: THE manifest of a service SHALL record every Encore resource gen writes for it in `encore.resources`, each with its kind, subject, name and declaring class, in a stable order. Sources: SRC-001, SRC-004
- **FR-002**: EVERY Encore emitter SHALL name a resource through `encoreNameOf(manifest, kind, subject)`, and the derived names SHALL equal the ones `origin/main` writes. Sources: SRC-001
- **FR-003**: WHEN a locked name differs from the one this run derives (by kind and subject, or by class when the subject changed too) `stackra gen --check` SHALL fail with `identity_changed`, unless the class carries `@Renamed(<the locked name>)` or the change is an event version bump. Sources: SRC-002
- **FR-004**: `defineService({ encore })` SHALL adopt a service, database, topic, subscription, CronJob, keyspace and bucket name by subject, and gen SHALL refuse an unknown subject (`encore_name_unknown`), a name Encore refuses, a map that is not one or an `encore` value not written inline (`encore_name_invalid`) and two resources of one kind on one name (`encore_name_collision`). Sources: SRC-003, SRC-005
- **FR-005**: `defineService({ encore: { paths: { prefix } } })` SHALL root every derived route of the service at `prefix` in place of `/<area>`, and `checkEndpoints` SHALL accept a route under it. Sources: SRC-002, SRC-005
- **FR-006**: THE keyspace and bucket rows SHALL use the same section, lock and `encoreNameOf`, so STA-2935's emitters inherit them. Sources: SRC-004

### Non-functional Requirements

- **NFR-001**: THE change SHALL leave every existing generated Encore file byte for byte as it was (the golden expected trees change only in their manifests). Sources: SRC-001

### Key Entities

- **EncoreResource**: `{ kind, subject, name, class?, adopted? }`, a row of `encore.resources`.
- **EncoreNames**: `{ service?, database?, paths?, topics?, subscriptions?, crons?, keyspaces?, buckets? }`.

## Acceptance criteria

- **AC-001**: WHEN the `adopted-encore-names` fixture is generated THE generated app SHALL declare exactly the legacy app's service, database, topic, subscription and CronJob names and route, and the manifest SHALL lock each as adopted.
- **AC-002**: IF the committed manifest locked another database or topic name THEN THE gen SHALL refuse with `identity_changed` and write nothing.
- **AC-003**: WHEN `@Renamed(<the locked name>)` is on the declaring class THE lock SHALL pass.
- **AC-004**: IF an adopted key names no resource, or a name breaks Encore's rule, or `encore` is not written inline, or two resources share a name THEN THE gen SHALL refuse with `encore_name_unknown`, `encore_name_invalid` or `encore_name_collision`.
- **AC-005**: WHEN a prefix is adopted THE derived routes SHALL start with it and pass `checkEndpoints`.
- **AC-006**: WHEN the existing golden fixtures are generated THE Encore files SHALL be unchanged.

## Success Criteria

- **SC-001**: a real Encore run of a converted demo service uses the adopted database (its migrated tables there, no database of the derived name) and serves its routes under the adopted root — verified by: e2e (`encore run` in the stackra-demo container on box 2)
- **SC-002**: the tests fail when the lock hook, the manifest section, an emitter's lookup or the prefix is removed — verified by: unit (revert check)

## Out of scope

- Keyspace and bucket emitters (STA-2935): their rows and lock come from here once they declare resources.
- One multi-member Encore app with committed output (STA-2932) and typed endpoints (STA-2934).
- The adopted migration history (another Window C item).
- `@stackra/scheduler`'s `encoreCronJobs()` keeps listing derived ids; dispatch is by action key, so an adopted id does not change it.

## Assumptions

- Encore's own name rules: services and databases lowercase words joined by `-` or `_`; topics, subscriptions, CronJobs and buckets kebab-case; keyspaces key patterns.

## Status history

- 2026-11-30 · — → Draft · spec author · written from the branch's diff and the item text
- 2026-11-30 · Draft → Clarified · spec author · scope fixed by the item text (emitters for keyspaces and buckets are STA-2935's)
- 2026-11-30 → Planned (plan.md) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built on the branch, tasks ticked)
