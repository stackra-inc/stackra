# Feature Specification: gen binds CallIsolation and UnitOfWork for services that own tenant rows

**Feature Branch**: `figentra/sta-2807-gen-bind-call-isolation`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: small

**Linear**: STA-2807

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Linear STA-2807: a generated service that owns tenant rows has no `CallIsolation` binding, so the forced
row-level policy refuses every pipeline call; an action's writes have no `UnitOfWork` to commit them.

## Problem

`stackra gen` builds each service's wiring from the pipeline ports the service reaches. A service that owns tenant
rows (an own or hosted `BelongsToTenant` or `BelongsToTenantOrPlatform` model) never reached `CallIsolation`, so its
calls ran without the caller's isolation transaction and `app.tenant_id`, and the forced row-level policy refused them.
A service with an action that declares `@stackra/database` never reached `UnitOfWork`, so the action's writes did not
commit.

## Discovery

### Sources

- **SRC-001**: `packages/developer/gen/src/core/functions/pipeline-ports.function.ts` and `generate-member.function.ts` on main: no port for `CallIsolation` or `UnitOfWork` (FR-001 to FR-004)
- **SRC-002**: ADR 0263 (gen writes the wiring), ADR 0239 decision 1, ADR 0495, ADR 0353 (FR-001, FR-002, FR-003)
- **SRC-003**: Linear STA-2807 (FR-001 to FR-004)

## Impact

- **Apps touched**: none
- **Services touched**: none (generated wiring of services that own tenant rows changes on their next gen)
- **Packages touched**: packages/developer/gen
- **Public contract change**: additive: `GEN_REACHED_PORTS` lists `CallIsolation`, `UnitOfWork` and `TenancyCheck`;
  new staged check code `call_isolation_missing`
- **Cross-service events**: none
- **Tenancy and data**: the generated wiring binds tenancy's `CallIsolationDriver`, so calls run inside the caller's
  isolation transaction; the runtime stays closed when no driver is bound
- **Security and privacy**: none new; row-level policy stays forced
- **Secrets**: none
- **ADR needed**: no; it applies ADR 0263, ADR 0239 decision 1, ADR 0495 and ADR 0353
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free
- **UI surfaces**: none
- **Docs to update**: none (the changeset carries the release note)
- **Lane**: lite
- **Change risk**: R1

## Requirements

### Functional Requirements

- **FR-001**: WHEN a service owns tenant rows or declares `@stackra/tenancy` THE generator SHALL make the service reach
  `CallIsolation` and bind the driver its manifest's driver table names.
- **FR-002**: WHEN a service has an own or hosted action and declares `@stackra/database` THE generator SHALL make the
  service reach `UnitOfWork` and bind `DatabaseUnitOfWorkDriver`.
- **FR-003**: WHILE the only declared placement map is the empty `memory` one THE generator SHALL NOT make the service
  reach `TenancyCheck`.
- **FR-004**: IF a service owns tenant rows and no own driver or declared package ships a `CallIsolation` driver THEN
  THE generator SHALL report `call_isolation_missing`, as a warning by default and a refusal under
  `STACKRA_GEN_STRICT=1`.

## Acceptance criteria

- **AC-001**: WHEN a service owns a `BelongsToTenant` model THE pipeline ports SHALL include `CallIsolation`.
- **AC-002**: WHEN a service declares `@stackra/database` and has an action THE pipeline ports SHALL include
  `UnitOfWork`.
- **AC-003**: WHEN only the `memory` placement map is declared THE pipeline ports SHALL exclude `TenancyCheck`.
- **AC-004**: IF a service owns tenant rows and no package ships a `CallIsolation` driver THEN THE check SHALL report
  `call_isolation_missing`.
- **AC-005**: WHEN the wiring is built from the committed tenancy, database and scope manifests THE wiring SHALL bind
  `CallIsolationDriver` and `DatabaseUnitOfWorkDriver`.

## Success Criteria

- **SC-001**: the gen unit tests for AC-001 to AC-005 pass — verified by: unit

## Design

### Summary

The pipeline-ports function adds the three ports from the service's models, actions and declared packages; a new
staged check reports a tenant-row owner with no `CallIsolation` driver.

### Architecture overview

`pipelinePorts` reads `ownsScopedRows` (new) and the declared packages; `generateMember` runs `checkCallIsolation`
(new) beside the other staged checks; `emitWiring` binds the reached ports from the manifests' driver tables, as
for every other port.

### Components and responsibilities

gen owns the port decision and the check; tenancy and database ship the drivers in their manifests.

### Files and folders

```text
packages/developer/gen/src/core/
├── constants/
│   ├── gen-reached-ports.constant.ts
│   └── staged-refusal-codes.constant.ts
└── functions/
    ├── check-call-isolation.function.ts
    ├── generate-member.function.ts
    ├── owns-scoped-rows.function.ts
    └── pipeline-ports.function.ts
```

### Data models and migrations

None.

### Contracts

Additive: three reached ports and one staged check code.

```ts
export function ownsScopedRows(ir: MemberIR): boolean;
export function checkCallIsolation(ir: MemberIR): GenError[];
export function pipelinePorts(ir: MemberIR): TokenRef[];
export const GEN_REACHED_PORTS: readonly string[];
```

### Error handling

`call_isolation_missing` is staged: a warning by default, a refusal under `STACKRA_GEN_STRICT=1`.

### Security and tenancy

Calls run in the caller's isolation transaction; with no driver the runtime still refuses.

### Testing strategy

Unit: `pipelinePorts`, the check, the reached-ports list and the wiring from the committed manifests.

### Rollout

Changeset minor for `@stackra/gen`; services pick it up on their next gen.

## Tasks

- [x] T001 `ownsScopedRows` in `packages/developer/gen/src/core/functions/owns-scoped-rows.function.ts` and the three ports in `packages/developer/gen/src/core/functions/pipeline-ports.function.ts` — covers: FR-001, FR-002, FR-003, AC-001, AC-002, AC-003
- [x] T002 `checkCallIsolation` in `packages/developer/gen/src/core/functions/check-call-isolation.function.ts`, its code in `packages/developer/gen/src/core/constants/staged-refusal-codes.constant.ts`, run by `packages/developer/gen/src/core/functions/generate-member.function.ts` — covers: FR-004, AC-004
- [x] T003 `GEN_REACHED_PORTS` in `packages/developer/gen/src/core/constants/gen-reached-ports.constant.ts` and the wiring test — covers: AC-005, SC-001

## Out of scope

- A real placement map for `TenancyCheck`.

## Assumptions

- tenancy's and database's committed manifests name `CallIsolationDriver` and `DatabaseUnitOfWorkDriver`.

## Status history

- 2026-11-30 · — → Draft · Flow lane (Claude) · created from STA-2807
- 2026-11-30 · Draft → Implementing · Flow lane (Claude) · small tier, no approval stop (ADR 0502)
