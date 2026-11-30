# Feature Specification: gen binds AccessControl to IAM in services that declare iam and scope

**Feature Branch**: `figentra/sta-2810-gen-bind-access-control`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: small

**Linear**: STA-2810

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Linear STA-2810: a generated service that declares `@stackra/iam` has no `AccessControl` binding, so a
signed-in call fails with 500 "AccessControl is not bound" instead of being decided by IAM.

## Problem

`stackra gen` binds system ports from the packages a service declares. The action pipeline's permission step,
`AccessControl`, had no system row, so a service that declares `@stackra/iam` and `@stackra/scope` got no binding and
every signed-in call failed closed with 500 "AccessControl is not bound" (ADR 0138, ADR 0208).

## Discovery

### Sources

- **SRC-001**: `packages/developer/gen/src/core/functions/system-driver-defaults.function.ts` on main: no system row for `AccessControl` (FR-001 to FR-005)
- **SRC-002**: ADR 0138 and ADR 0208 (the permission step is IAM's), ADR 0263 (gen writes the wiring) (FR-001 to FR-005)
- **SRC-003**: Linear STA-2810 and its tier ruling (FR-001 to FR-006)

## Impact

- **Apps touched**: none
- **Services touched**: none (generated wiring of services that declare iam and scope changes on their next gen)
- **Packages touched**: packages/developer/gen
- **Public contract change**: additive: `GEN_REACHED_PORTS` lists `AccessControl`, `PolicySource`,
  `PolicySnapshotStore` and `ScopeTree`
- **Cross-service events**: none
- **Tenancy and data**: `PolicySnapshotStore` and `ScopeTree` read the service's own Postgres tables when
  `@stackra/database` is declared
- **Security and privacy**: the decision point reads the production `store` source, never `memory`: a principal with
  no stored snapshot holds nothing, so a fresh service answers 403 and never allows by default
- **Secrets**: none
- **ADR needed**: no; it applies ADR 0138, ADR 0208 and ADR 0263
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free
- **UI surfaces**: none
- **Docs to update**: none (the changeset carries the release note)
- **Lane**: lite
- **Change risk**: R1

## Requirements

### Functional Requirements

- **FR-001**: WHEN a service declares `@stackra/iam` and `@stackra/scope` THE generator SHALL bind `AccessControl` to
  IAM's `iam` driver.
- **FR-002**: WHEN a service declares `@stackra/iam` and `@stackra/scope` THE generator SHALL bind `PolicySource` to the
  `store` source.
- **FR-003**: WHEN a service declares `@stackra/iam` and `@stackra/database` THE generator SHALL bind
  `PolicySnapshotStore` to `postgres`.
- **FR-004**: WHEN a service declares `@stackra/scope` and `@stackra/database` THE generator SHALL bind `ScopeTree` to
  `postgres`.
- **FR-005**: IF a service declares `@stackra/iam` without `@stackra/scope` THEN THE generator SHALL write no
  `AccessControl` row.
- **FR-006**: IF a service declares neither `@stackra/iam` nor `@stackra/scope`, or only `@stackra/scope`, THEN THE
  generator SHALL write no `AccessControl`, `PolicySource` or `PolicySnapshotStore` row, so its wiring is unchanged.

## Acceptance criteria

- **AC-001**: WHEN the declared packages are iam and scope THE system defaults SHALL hold `AccessControl` on `iam` and
  `PolicySource` on `store`.
- **AC-002**: WHEN `@stackra/database` is declared beside iam THE system defaults SHALL hold `PolicySnapshotStore` on
  `postgres`.
- **AC-003**: WHEN `@stackra/database` is declared beside scope THE system defaults SHALL hold `ScopeTree` on `postgres`.
- **AC-004**: IF scope is not declared THEN THE system defaults SHALL hold no `AccessControl` row.
- **AC-005**: WHEN the reached ports are listed THE list SHALL include the four ports.
- **AC-006**: IF neither iam nor scope is declared THEN THE system defaults and the generated wiring SHALL hold none of
  the four ports.
- **AC-007**: IF only iam or only scope is declared THEN THE system defaults SHALL hold no `AccessControl`,
  `PolicySource` or `PolicySnapshotStore` row.

## Success Criteria

- **SC-001**: the gen unit tests for AC-001 to AC-007 pass — verified by: unit

## Design

### Summary

Four system-port rows in gen's driver defaults; the four ports join the reached-ports list.

### Architecture overview

`systemDriverDefaults` gains rows for `AccessControl`, `PolicySource`, `PolicySnapshotStore` and `ScopeTree`, each
gated on the packages it needs; `GEN_REACHED_PORTS` lists them so their driver tables are written.

### Components and responsibilities

gen owns the defaults; iam and scope ship the drivers.

### Files and folders

```text
packages/developer/gen/src/core/
├── constants/
│   └── gen-reached-ports.constant.ts
└── functions/
    └── system-driver-defaults.function.ts
```

### Data models and migrations

None.

### Contracts

Additive: four reached ports.

```ts
interface SystemPort {
  readonly package: string;
  readonly port: ClassRef;
  readonly server?: string;
  readonly requires?: readonly string[];
}
export function systemDriverDefaults(
  ir: MemberIR,
  runtime?: "browser" | "native",
): SystemDriverDefault[];
export const GEN_REACHED_PORTS: readonly string[];
```

### Error handling

A service that lacks scope gets no `AccessControl` row and keeps failing closed.

### Security and tenancy

Deny by default: the `store` source holds nothing for a principal with no snapshot, so the answer is 403.

### Testing strategy

Unit: the system defaults for each package combination and the reached-ports list.

### Rollout

Changeset minor for `@stackra/gen`; services pick it up on their next gen.

Before any Academorix service adopts this binding, the adoption is HIGH risk and the test track runs an adversarial verify of it.

## Tasks

- [x] T001 The four rows in `packages/developer/gen/src/core/functions/system-driver-defaults.function.ts` — covers: FR-001, FR-002, FR-003, FR-004, FR-005, AC-001, AC-002, AC-003, AC-004
- [x] T002 The four ports in `packages/developer/gen/src/core/constants/gen-reached-ports.constant.ts` — covers: AC-005, SC-001
- [x] T003 The no-binding cases (neither, iam only, scope only) in `packages/developer/gen/src/core/functions/__tests__/system-driver-defaults.function.test.ts` — covers: FR-006, AC-006, AC-007

## Out of scope

- The template example declaring `@stackra/scope` (the template repository's half of STA-2810).

## Assumptions

- iam's and scope's manifests name the `iam`, `store` and `postgres` drivers.

## Status history

- 2026-11-30 · — → Draft · Flow lane (Claude) · created from STA-2810
- 2026-11-30 · Draft → Implementing · Flow lane (Claude) · small tier, no approval stop (ADR 0502)
