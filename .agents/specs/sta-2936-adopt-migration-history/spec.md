# Feature Specification: adopt an applied raw-SQL migration history, and accept a product's folders and integrations

**Feature Branch**: `figentra/sta-2936-adopt-migration-history`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2936

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Academorix moves to Stackra in Window C. Its Encore app has 499 applied migration files in sequential mode,
one folder per database (`1_people.up.sql`, `2_wiring.up.sql`, …, with gaps). Gen numbers every compiled step from
`0001` in its own order, so adopting a service gave a new stream whose versions collide with what `schema_migrations`
already records: Encore skips a version at or below the one it holds, and renumbering breaks the history. The Window C
trial also put the 17 package migrations at `0001..0017`. Academorix also groups services in product folders
(`services/<product>/<name>`) and deployed platform integrations under `packages/integrations/<platform>`, and names
its packages `@academorix/*`; the validator places a runway file only at `services/<name>` and `apps/<name>`, and
reads every `packages/*` member as a library.

### Sources

- `packages/developer/gen/src/node/functions/compile-migrations.function.ts`,
  `packages/developer/gen/src/core/functions/migration-step-names.function.ts`,
  `packages/developer/gen/src/core/functions/emit-migrations.function.ts`,
  `packages/developer/gen/src/core/functions/check-migration-lock.function.ts`,
  `packages/developer/gen/src/node/functions/generate.function.ts` on `origin/main`
- `packages/developer/repo-checks/src/node/functions/runway-kind-of.function.ts`, `tier-for.function.ts`,
  `structure-findings.function.ts` on `origin/main`
- ADR 0159 (decision 2, the numbering; the 2026-10-23 note and STA-2160, the SHA-256 lock; decision 3, the safety
  classes), ADR 0294 decision 20 (a Postgres schema per module), ADR 0296 (runway placement), ADR 0003 (tiers)
- Linear STA-2936 (asked by the Academorix CTO for Window C, 30 Nov) and its comment of 30 Nov (the owner's
  exception for `packages/integrations/<platform>`, via the CTO)
- FR-001 to FR-009: the branch's diff against `main` and its tests

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: `apps/docs` (ADR 0159 amendment note)
- **Services touched**: none (`services/example` and `services/health` adopt nothing; `stackra gen --check` passes
  unchanged on both)
- **Packages touched**: `packages/developer/gen` (the adopted history, the lock rule, the Encore copy, an integration
  read as an app), `packages/developer/repo-checks` (product folders and deployed integrations)
- **Public contract change**: additive. `MigrationUnit` (exported type of `@stackra/gen`) gains the optional
  `adopted` field; `compileMigrations` returns `adopted` paths; `runwayKindOf` takes an optional second argument
  (`members`) and `checkRunwayFiles` an optional `members` input. Behaviour: gen reads
  `src/modules/<key>/database/applied/` and writes its files at the head of `.stackra/migrations`, and the lock section
  holds `<key>.applied_<name>` entries. New gen refusals: `migration_adopted_late`, `migration_adopted_twice`,
  `migration_adopted_layout`, `migration_adopted_name`, `migration_adopted_version_twice`,
  `migration_adopted_down_orphan`, `migration_adopted_encoding`. `tierFor("packages/integrations/<platform>")` is
  `tier:app`.
- **Cross-service events**: none
- **Tenancy and data**: no run-time change. The adopted files are the SQL a database already applied; gen copies them
  and never runs them.
- **Security and privacy**: no personal data; schema SQL only. A changed byte of an applied file is refused, so the
  stream never drifts from what a database recorded.
- **Secrets**: none
- **ADR needed**: no new ADR; ADR 0159 gets an amendment note of 2026-11-30 (written here) describing the adopted
  history
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `apps/docs/src/docs/adr/0159-migrations-gen-ordered-sql-and-safety-rules.mdx` (amendment note),
  `packages/developer/gen/README.md` (the migrations row), `packages/developer/repo-checks/README.md` (product
  layouts), a minor changeset for `@stackra/gen` and `@stackra/repo-checks`
- **Lane**: full (new generated-stream behaviour, new refusals and an exported type change)
- **Change risk**: R2 (what gen writes into a database's migration folder)

## Glossary _(full lane)_

- **Adopted history**: the `.up.sql` (and `.down.sql`) files a module's database already applied with another runner,
  kept unchanged in `src/modules/<key>/database/applied/`.
- **Version**: the leading number of an adopted file name, the one Encore records in `schema_migrations`.
- **Compiled migration**: a `.migration.ts` gen compiles, the member's own or a declared package's.
- **Product folder**: `services/<product>/`, a folder that groups a product's service members.
- **Deployed integration**: a member under `packages/integrations/<platform>` that is deployed (Shopify, WordPress).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - An existing Encore database keeps its history (Priority: P1)

The Academorix CTO moves the `people` service onto Stackra. Its database recorded versions 1 to 11. He moves the
files, unchanged, to `src/modules/people/database/applied/` and runs `stackra gen`. The Encore migration folder holds
the same 11 files byte for byte, then the package and own migrations from `0012`. Encore applies only those.

**Why this priority**: without it, Academorix cannot switch (the issue says so).

**Independent Test**: `compileMigrations` on a hermetic host with an applied folder and two package migrations.

**Acceptance Scenarios**:

1. **Given** applied files `1_people` (with a down file) and `11_registration_form`, and two package migrations,
   **When** gen compiles, **Then** the stream is `1_people.up.sql`, `1_people.down.sql`, `11_registration_form.up.sql`,
   `0012_…`, `0013_…`, the adopted contents identical to the files.
2. **Given** that stream applied by Encore to a database that recorded versions 1 to 11, **When** the service runs,
   **Then** Encore applies `0012` onwards only and the adopted tables and rows are untouched.

---

### User Story 2 - An applied file never changes (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a committed lock, **When** one byte of an adopted file changes (a line ending), **Then** gen refuses
   with `migration_locked_changed` and writes nothing.
2. **Given** a compiled migration already locked, **When** a new file is added to the history, **Then** gen refuses
   with `migration_adopted_late`.

---

### User Story 3 - The validator accepts a product's layout (Priority: P2)

**Acceptance Scenarios**:

1. **Given** `services/academy/people/runway.yaml` at a member's root, **When** `stackra check` runs, **Then** it is
   read as a service runway and `people` is a service key for the root runway's placement.
2. **Given** `packages/integrations/shopify` with a `runway.yaml` and `tier:app` in its turbo tags, **When**
   `stackra check` runs, **Then** neither the tier nor the runway file is refused, and gen reads the member as an app
   when it has no `define*` call.
3. **Given** a product repository member named `@academorix/people`, **Then** no package-name finding.

---

### Edge Cases

- **EC-01**: Versions sort as numbers (`10_erasure` after `9_search_trgm`); gaps are kept (Encore allows them).
- **EC-02**: An adopted file that reads like an online step (`-- stackra:transactional=false` first) is still copied
  to Encore unchanged.
- **EC-03**: A compiled migration may name an adopted id in `Migration({ after })`; it is met by the history's place
  at the head.
- **EC-04**: A data write or a lock in an adopted file is classified (`banned`) but never refused: a database already
  ran it.
- **EC-05**: Adopted tables in `public` are outside every module schema, so `stackra db diff` (which reads the module
  schemas) never reports them, and nothing asks to move them.
- **EC-06**: A runway file inside a member (`services/notes/src/runway.yaml`) is still misplaced; the nested forms
  count only at a member's root.
- **EC-07**: A deployed integration with a `define*` call keeps the layout the call declares.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Gen SHALL read a service module's `database/applied/` files (`<digits>_<name>.up.sql`, optional
  `.down.sql`) as adopted units `<key>.applied_<name>`, in version order (`readAdoptedMigrations`).
- **FR-002**: THE compiled stream SHALL start with the adopted files, byte for byte under their own names, and number
  the compiled steps from the highest adopted version plus one (`migrationStepNames`, `emitMigrations`).
- **FR-003**: Each adopted file SHALL be locked in the manifest's `migrations` section by the SHA-256 of its name and
  bytes, ahead of every compiled entry; a change or removal SHALL be refused as for any locked migration.
- **FR-004**: IF an adopted file is not locked while a compiled migration or a higher adopted version is THEN gen SHALL
  refuse it with `migration_adopted_late`.
- **FR-005**: Gen SHALL refuse two adopting modules (`migration_adopted_twice`), a package's applied folder
  (`migration_adopted_layout`), a misnamed file (`migration_adopted_name`), a version used twice
  (`migration_adopted_version_twice`), a lone `.down.sql` (`migration_adopted_down_orphan`) and a file that is not
  UTF-8 (`migration_adopted_encoding`).
- **FR-006**: Adopted files SHALL NOT be compiled (no authoring rule applies) and their statements SHALL count as
  released for the safety classes; the Encore copy SHALL be the file itself.
- **FR-007**: `runwayKindOf` SHALL read `services/<product>/<name>/runway.yaml` as a service's and
  `packages/integrations/<platform>/runway.yaml` as an app's when that folder is a member, and the root runway's
  placement SHALL key a nested service by its own folder (`serviceKeysOf`).
- **FR-008**: `tierFor("packages/integrations/<platform>")` SHALL be `tier:app`.
- **FR-009**: Gen SHALL read a member under `packages/integrations/<platform>` with no `define*` call as an app.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a service adopts versions 1..N THE compiled stream SHALL hold those files byte for byte first and
  number the next compiled step N+1.
- **AC-002**: WHEN Encore runs that stream against a database that recorded 1..N THE run SHALL apply only N+1 onwards
  and keep the adopted tables and rows.
- **AC-003**: WHEN one byte of a locked adopted file changes THE gen run SHALL refuse with `migration_locked_changed`.
- **AC-004**: WHEN an adopted file joins after a compiled migration was locked THE gen run SHALL refuse with
  `migration_adopted_late`.
- **AC-005**: WHEN an adopted file holds a data write THE gen run SHALL compile and class it `banned` without refusing.
- **AC-006**: WHEN the structure phase reads a service in a product folder or a deployed integration with a runway file THE validator SHALL report no finding for its tier, its name or its runway placement.
- **AC-007**: WHEN a member's applied folder breaks a rule of FR-005 THE gen run SHALL refuse it with the named code and
  write nothing.
- **AC-008**: WHEN an adopted file opens with `-- stackra:transactional=false` THE Encore copy SHALL still be the file
  byte for byte.
- **AC-009**: WHEN a member under `packages/integrations/<platform>` has no `define*` call THE gen run SHALL read it as
  an app.

## Success Criteria _(mandatory)_

- **SC-001**: `read-adopted-migrations.function.test.ts`, `compile-migrations.function.test.ts`,
  `check-migration-lock.function.test.ts`, `emit-migrations.function.test.ts`, `encore-migration-files.function.test.ts`
  and `read-member-facts.function.test.ts` prove FR-001 to FR-006 and FR-009, and fail when the change is reverted —
  verified by: unit
- **SC-002**: `repository-checks.test.ts` proves FR-007 and FR-008, and fails when the change is reverted — verified
  by: unit
- **SC-003**: an Encore app in `stackra-demo` applies a raw history 1..N, then the Stackra-generated stream of the same
  service runs against the same database and applies only N+1 onwards — verified by: manual (box 2)
- **SC-004**: the gen and repo-checks tests, typecheck, oxlint and oxfmt pass, and `stackra gen --check` passes on
  `services/example` and `services/health` — verified by: manual

## Compatibility and migration

- A member without `database/applied/` is unchanged: no new file, no lock entry, the same numbering.
- To adopt, move a database's applied files unchanged to one module's `database/applied/`, before any compiled
  migration of that member is locked, and commit the manifest gen writes.
- The Encore database name must be the one the files were applied to; the member key gives it today, and STA-2933
  lets a service adopt another name.

## Risks

- **R-1**: Encore in sequential mode skips a version at or below the recorded one. The lock rule (FR-004) is what
  keeps a late file from being skipped silently.
- **R-2**: `stackra db diff` replays the adopted files on PGlite; an extension PGlite lacks makes the replay fail with
  its message (a stricter failure, never a wrong diff).

## Out of scope

- A Stackra model mapped onto an adopted `public` table (models still live in their module's schema).
- Gen's discovery of sibling service manifests across product folders (`services/<other product>/<name>`).
- `SQLDatabase.named()` reads of another service's database.

## Assumptions

- The adopted files are UTF-8 (Encore's runner reads them as text).

## Open questions

None.

## Amendments

None.

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2936 session) · created from the branch diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2936 session) · clarifications complete
- 2026-11-30 · Clarified → Planned · Claude (STA-2936 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2936 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2936 session) · T001 to T010 on the branch
