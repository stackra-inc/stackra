# Implementation Plan: adopt an applied raw-SQL migration history, and accept a product's folders and integrations

**Spec**: `.agents/specs/sta-2936-adopt-migration-history/spec.md` · **Linear**: STA-2936 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2936-adopt-migration-history/spec.md`

## Summary

`readAdoptedMigrations` reads one service module's `database/applied/` files as adopted `MigrationUnit`s (the new
optional `adopted` field holds the name, version and both texts). `compileMigrations` puts them at the head of the
ordered stream, outside `orderMigrations`, locks them with the rest and releases their statements for
`classifyMigrations`. `migrationStepNames` keeps an adopted name and continues the sequence after its version, and
`emitMigrations` writes it byte for byte. `checkMigrationLock` gives an adopted file no gap and refuses a late one.
`encoreMigrationFiles` copies the stream to Encore and leaves adopted files as they are. In repo-checks, `tierFor`,
`runwayKindOf` and the new `serviceKeysOf` accept the two product layouts; `readMemberFacts` reads an integration with
no `define*` call as an app.

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/developer/gen` (`@stackra/gen`), `packages/developer/repo-checks` (`@stackra/repo-checks`),
  `apps/docs`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); hermetic temp hosts for `compileMigrations` and
  `readAdoptedMigrations`; an Encore run in `stackra-demo` on box 2 for SC-003
- **Storage**: none
- **Runtime target**: the stream functions are isomorphic; `readAdoptedMigrations`, `compileMigrations` and
  `generate` are node

## Constitution Check

| Law                                   | Result | Note                                                               |
| ------------------------------------- | ------ | ------------------------------------------------------------------ |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import edge                                                 |
| Secrets (ADR 0009)                    | N/A    | no secret is read or named                                         |
| Security                              | PASS   | applied SQL is copied, never run by gen; a changed byte is refused |
| HTTP and events                       | N/A    | no route, header or event changes                                  |
| Tenancy                               | N/A    | no tenant data                                                     |
| Delegation                            | PASS   | one session, one branch                                            |
| Not built yet (ADR 0011)              | PASS   | nothing from the table                                             |
| Test placement (ADR 0022)             | PASS   | tests sit in `__tests__/` beside each changed file                 |
| Versions and catalogs                 | PASS   | no dependency added                                                |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                  |
| Licence tier (ADR 0077)               | PASS   | free                                                               |
| Docs and ADRs                         | PASS   | ADR 0159 amendment note, two READMEs and a changeset               |

## Deploy modes

| Mode       | Behaviour                                                            |
| ---------- | -------------------------------------------------------------------- |
| SaaS       | Encore applies the stream; the adopted versions are already recorded |
| On-prem    | the upgrade job applies the same files by version                    |
| Air-gapped | same                                                                 |

## Correctness properties

- **P-001**: for every adopted file, the stream holds a file of the same name with the same bytes — Validates: FR-002, FR-006
- **P-002**: every compiled step's version is above every adopted version — Validates: FR-002
- **P-003**: a lock entry of an adopted file changes with any byte of it — Validates: FR-003
- **P-004**: no adopted file is accepted that a database holding the locked versions would skip — Validates: FR-004
- **P-005**: a nested runway file is placed only at a member's root — Validates: FR-007
- **P-006**: the adopted units of a folder are exactly its `.up.sql` files, in ascending numeric version — Validates: FR-001
- **P-007**: an applied folder that breaks a rule yields its refusal and no unit — Validates: FR-005
- **P-008**: `tierFor` is `tier:app` exactly for `packages/integrations/<one folder>` among `packages/` members — Validates: FR-008
- **P-009**: a member under `packages/integrations/<platform>` is never read as a package unless its `define*` call says so — Validates: FR-009

## Architecture overview

```text
readAdoptedMigrations(root) ──► adopted units (version order, sha256 of name + bytes)
compileMigrations ── compiled units ── checkMigrationLock(locked, adopted + compiled)
                  └─ orderMigrations(compiled) ── [adopted..., ordered...] ── classifyMigrations(released += adopted)
                  └─ emitMigrations ──► .stackra/migrations (adopted names, then N+1...) + lock + adopted paths
generate ── encoreMigrationFiles(files, folder, adopted) ──► stackra-encore/<member>/migrations
stackra check ── runwayKindOf(path, members), serviceKeysOf(dirs), tierFor(dir)
```

## Components and responsibilities

- `readAdoptedMigrations` (gen node): the adopted units and their refusals.
- `MigrationUnit.adopted` (gen core type): an adopted file's name, version and texts.
- `migrationStepNames`, `emitMigrations` (gen core): names and files of the stream.
- `checkMigrationLock` (gen core): no gap for an adopted file; `migration_adopted_late`.
- `encoreMigrationFiles` (gen core): the Encore copy.
- `compileMigrations`, `generate` (gen node): wiring.
- `readMemberFacts` (gen node): an integration's fallback layout.
- `tierFor`, `runwayKindOf`, `serviceKeysOf`, `checkRunwayFiles`, `structureFindings` (repo-checks).

## Files and folders

```text
packages/developer/gen/
├── README.md
├── package.json (scripts run for T011; unchanged)
└── src/
    ├── core/
    │   ├── functions/
    │   │   ├── check-migration-lock.function.ts
    │   │   ├── emit-migrations.function.ts
    │   │   ├── encore-migration-files.function.ts
    │   │   ├── migration-step-names.function.ts
    │   │   └── __tests__/
    │   └── types/migration-unit.type.ts (`MigrationUnit.adopted`)
    └── node/functions/
        ├── compile-migrations.function.ts
        ├── generate.function.ts
        ├── read-adopted-migrations.function.ts
        ├── read-member-facts.function.ts
        └── __tests__/
packages/developer/repo-checks/
├── README.md
└── src/node/functions/
    ├── check-runway-files.function.ts
    ├── runway-kind-of.function.ts
    ├── service-keys-of.function.ts
    ├── structure-findings.function.ts
    ├── tier-for.function.ts
    └── __tests__/repository-checks.test.ts
apps/docs/src/docs/adr/0159-migrations-gen-ordered-sql-and-safety-rules.mdx
.changeset/adopted-migration-history.md
```

## Rollout

- Ships in the next `@stackra/gen` and `@stackra/repo-checks` minor (changeset). Nothing changes for a member without
  `database/applied/`: `services/example` and `services/health` pass `stackra gen --check` unchanged.
- Academorix adopts per service in Window C: move one database's applied files to one module's `database/applied/`,
  run `stackra gen`, commit the manifest, deploy; Encore applies only the new versions. Before the first deploy,
  `stackra gen --check` in CI holds the lock.
- Rollback: revert the release; an adopted service then falls back to its own Encore folder, which still holds the
  same files, so no database is touched.

## Data models and migrations

none (no migration added; gen copies applied ones)

## Contracts

- `MigrationUnit.adopted?: { name, version, up, down? }`; `compileMigrations(...).adopted?: string[]`.
- Lock entry id of an adopted file: `<module>.applied_<file name without .up.sql>`.
- Gen refusals: `migration_adopted_late`, `migration_adopted_twice`, `migration_adopted_layout`,
  `migration_adopted_name`, `migration_adopted_version_twice`, `migration_adopted_down_orphan`,
  `migration_adopted_encoding`.
- `runwayKindOf(path, members?)`; `checkRunwayFiles({ …, members? })`; `serviceKeysOf(dirs)`.

## Error handling

Every adopted refusal is a gen refusal: the run writes nothing. The validator reports findings as before.

## Security and tenancy

Gen never runs the adopted SQL; it copies it. The lock refuses any change to an applied file.

## Testing strategy

- AC-001, AC-005: `compile-migrations.function.test.ts`, `emit-migrations.function.test.ts`.
- AC-002: the Encore proof on box 2 (SC-003).
- AC-003, AC-004: `check-migration-lock.function.test.ts`, `compile-migrations.function.test.ts`.
- FR-001, FR-005: `read-adopted-migrations.function.test.ts`.
- FR-006 (Encore copy): `encore-migration-files.function.test.ts`.
- AC-006, FR-007 to FR-009: `repository-checks.test.ts`, `read-member-facts.function.test.ts`.
