# Feature Specification: gen writes the Encore services of a member of an existing multi-member Encore app, committed

**Feature Branch**: `figentra/sta-2932-encore-host-app`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2932

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Academorix is one Encore app (`services/encore.app`) with 48 members, and Encore Cloud builds it from git.
To move onto Stackra one member at a time, gen must write a member's Encore services into that existing app and the
output must be committed. The Window C example (Academorix at `@stackra` 0.33.0) found four blockers: gen needs
`providers.encore.app` in the root runway (`encore_app_missing`); gen writes its own `encore.app` at the member root,
inside `services/` (the stray check only looks at the repository root); the output folder (now `stackra-encore/`,
fixed on `main` since the 2026-11-10 amendment of ADR 0091) is gitignored, while Encore Cloud runs no gen; and the
generated code and the member's own code import `#node/*` and `#stackra/*`, which Encore's parser cannot resolve.

### Sources

- Linear STA-2932 and its Window C findings comment (2026-11-29)
- The box 2 proof runs and the review of 2026-11-30 (see Amendments), the source of FR-009 to FR-011
- `packages/developer/gen/src/node/functions/encore-app.function.ts` and `generate.function.ts` on `origin/main`
- ADR 0091 (decision 2 as amended 2026-11-09 and 2026-11-10; the open question on several members in one app), ADR 0029
  (one Encore app), ADR 0294 (decisions 10 and 22: committed output and `stackra gen --check`)
- A spike on box 2 with Encore 1.58.8 (`wt/2932-probe`, `wt/2932-probe2`): a two-member app parses and serves only
  when the app's root tsconfig `paths` lists the members' `#` targets; a member's package.json `imports` or its own
  tsconfig `paths` alone give "unable to resolve module #node/helper: failed to get the node_modules path"
- FR-001 to FR-008: the branch's diff against `main` and its tests

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: `apps/docs` (ADR 0091 amendment of 2026-11-30)
- **Services touched**: none in this repository (a service member inside an existing Encore app changes on its next
  `stackra gen`)
- **Packages touched**: `packages/developer/gen` (`encoreApp`, `generate`, new `encoreHostMembers`, `encoreHostPaths`,
  `encoreOutputIgnored`, `emitEncoreHostPaths`, `ENCORE_HOST_PATHS_MARKERS`, `ENCORE_HOST_COMMITTED`,
  `schedulesCronJobId`, `memberCronJobId`, a golden fixture), `packages/runtime/scheduler` (`encoreCronJobs(member)`)
- **Public contract change**: additive. `encoreApp` also returns `host`. Gen writes a block in an existing Encore
  app's `tsconfig.json`, outside the member, and treats more generated files as committed for such a member. New
  findings: the refusals `encore_host_tsconfig` and `encore_app_nested`, the warning `encore_output_ignored`.
  `@stackra/gen` exports `schedulesCronJobId` and `memberCronJobId`, and `encoreCronJobs` of `@stackra/scheduler`
  takes an optional `member`. Behaviour change for every service: every CronJob is named after the member, the
  stored schedules' minute tick `<member>-scheduler-schedules` (no longer `scheduler-schedules`) and each cron
  action's `<member>-<cronJobId(key)>`, since a CronJob id is unique across an Encore app (FR-009). Nothing else changes for
  a service that is not inside an existing Encore app.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: none. Gen reads package.json `imports` maps and runs `git check-ignore`; no secret, no
  personal data.
- **Secrets**: none
- **ADR needed**: yes, an amendment: ADR 0091, amendment of 2026-11-30 (a member of an existing Encore app), which
  settles the question the 2026-11-09 amendment left open for this case
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `apps/docs/src/docs/adr/0091-generated-encore-app-in-stackra-folder.mdx` (amendment),
  `packages/developer/gen/README.md` (a member of an existing Encore app), `packages/developer/gen/AGENTS.md`,
  `packages/developer/gen/__golden__/README.md` (the new fixture), `packages/runtime/scheduler/README.md` (the tick's
  id), minor changesets for `@stackra/gen` and `@stackra/scheduler`
- **Lane**: full (gen writes a file outside the member root and a new committed-output rule)
- **Change risk**: R2 (a host's tsconfig is edited by gen; a member of an existing app no longer gets `encore.app`)

## Glossary _(full lane)_

- **Existing Encore app** (host app): the nearest folder between a member and the repository root that holds an
  `encore.app`, such as Academorix's `services/`.
- **Host member**: a folder below the host app with a package.json and a `stackra.config.ts` whose layout is a service,
  and no authored `src/main.ts`. The app's hand-written Encore services are not host members.
- **Paths block**: the lines between the two `ENCORE_HOST_PATHS_MARKERS` comments in the host app's tsconfig
  `compilerOptions.paths`, which gen owns.
- **Committed output**: `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` of a host member, plus the paths
  block.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A member converted inside the existing app builds on Encore Cloud (Priority: P1)

Academorix converts one service under `services/` to Stackra. `stackra gen` in that member writes its Encore services
and the app's tsconfig paths block. The team commits them. Encore Cloud builds the one app from git, with the converted
member beside the 47 hand-written ones.

**Why this priority**: Academorix cannot switch any member until this works.

**Independent Test**: the `encore-host-app` golden fixture, and the box 2 proof (`encore gen client` and `encore run`
from the app folder).

**Acceptance Scenarios**:

1. **Given** `services/encore.app` and no `providers.encore.app` in the root runway, **When** gen runs in
   `services/shop`, **Then** it refuses nothing and writes no `services/shop/encore.app`.
2. **Given** two Stackra members and a hand-written service in the app, **When** gen runs in either member, **Then**
   `services/tsconfig.json` holds both members' `#` targets in the same block, and the hand-written service is
   untouched.
3. **Given** the committed output, **When** `encore gen client` runs in the app folder, **Then** it parses every
   service.

---

### User Story 2 - CI catches output that is missing or stale (Priority: P1)

A developer changes an action and forgets to run gen, or the output was never committed. `stackra gen --check` in CI
fails and names the files.

**Acceptance Scenarios**:

1. **Given** a clean clone whose `stackra-encore/shop/api.ts`, `.stackra/gen/wiring.ts` or `.stackra/entry/server.ts`
   is missing, **When** `stackra gen --check` runs, **Then** it fails and names them.
2. **Given** a hand-edited Encore file, a leftover file in `stackra-encore/` or a paths block that differs, **When** the
   check runs, **Then** it fails; a write run restores the files and deletes the leftover.
3. **Given** a `.gitignore` that ignores `.stackra/`, **When** gen runs, **Then** it warns `encore_output_ignored`.

---

### Edge Cases

- **EC-01**: An `encore.app` at the repository root is still `encore_app_stray`, also for a member inside a host app.
- **EC-02**: A member-root `encore.app` that gen wrote before (only `id` and `lang`) is deleted by a write run and
  reported by `--check`; any other is refused as `encore_app_nested`.
- **EC-03**: The paths block is placed at the top of an existing `paths`, or a `paths` is added to `compilerOptions`;
  the host's own entries and comments stay. It never leaves a trailing comma before `}`. A second run replaces only the
  block.
- **EC-04**: A host tsconfig that is missing, has no `compilerOptions`, or sets a `baseUrl` other than `.` is refused as
  `encore_host_tsconfig`.
- **EC-05**: An `imports` condition object gives its `node`, `import` or `default` target; a target that does not start
  with `./` is skipped.
- **EC-06**: Two members with a file at the same `#` path: the parser reads the first member's file (path order); at
  run time each member's own `imports` apply. Documented, not refused.
- **EC-07**: The ignore warning is skipped when git is missing, the member is no git checkout, or the member folder is
  itself ignored.
- **EC-08**: A package or a v2 service inside the host app writes nothing to the app.
- **EC-09**: Two members that host one package with cron actions (`@stackra/data-maintenance`, say) run the same
  locked keys; their CronJobs differ by the member prefix (FR-009). Two members that host one package exposing
  routes declare the same HTTP path, which Encore refuses when it parses the app; gen checks routes per member only,
  so such a package is hosted by one member. Documented, not refused.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001** (example-only): WHEN an `encore.app` sits in a folder between a service member and the repository root, `encoreApp`
  SHALL return that folder as `host`, write no member `encore.app`, and not read `providers.encore.app`.
- **FR-002**: FOR a host member's full run, gen SHALL write the host app's tsconfig.json with the paths block holding
  the package.json `imports` of every host member, targets relative to the app, members in path order and keys
  sorted, the same for every member's run (`encoreHostPaths`, `emitEncoreHostPaths`).
- **FR-003** (example-only): Gen SHALL refuse a host tsconfig it cannot place the block in as `encore_host_tsconfig` (EC-04).
- **FR-004** (example-only): FOR a host member, `generate` with `check` SHALL report a missing file under `stackra-encore/`,
  `.stackra/entry/` or `.stackra/gen/` and a missing or drifted paths block as changed.
- **FR-005** (example-only): FOR a host member, gen SHALL delete a file in `stackra-encore/` that the run did not produce, and
  `--check` SHALL report it.
- **FR-006** (example-only): FOR a host member, gen SHALL delete a member-root `encore.app` in gen's shape and refuse any other as
  `encore_app_nested` (EC-02).
- **FR-007** (example-only): FOR a host member, gen SHALL warn `encore_output_ignored` when git ignores a committed output file
  (EC-07).
- **FR-008**: For a service that is not inside a host app, gen's output and refusals SHALL stay as on `main`, except
  the CronJob id of FR-009 (every other golden file unchanged).
- **FR-009**: Gen SHALL name the stored schedules' minute tick `schedulesCronJobId(member)`
  (`<member-in-kebab-case>-scheduler-schedules`) and each cron action's CronJob `memberCronJobId(member, key)`
  (`<member-in-kebab-case>-<cronJobId(key)>`) in the emitted CronJobs and in the manifest's CronJob collision check,
  and `encoreCronJobs(member)` SHALL give the same ids, so two services of one Encore app declare different
  CronJobs, also when both host a package with cron actions (EC-09).
- **FR-011** (example-only): FOR a host member, gen SHALL refuse as `encore_host_dependency_missing` each runtime dependency of the
  member that the host app's package.json does not declare, naming the package and the member's specifier, and SHALL
  NOT edit that package.json.
- **FR-010** (example-only): THE Encore copy of each compiled migration (`encoreMigrationSql`) SHALL let a create-if-missing role
  block pass on `unique_violation` as well as `duplicate_object`, since Encore migrates the app's databases at once and
  a role belongs to the cluster; `.stackra/migrations` and the migration lock stay as they are.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a service member sits below `services/encore.app` THE gen run SHALL succeed without
  `providers.encore.app` and write no member `encore.app`.
- **AC-002**: WHEN gen runs in a host member THE host app's tsconfig SHALL list every host member's `#` targets in the
  paths block and keep the host's own entries and comments.
- **AC-003**: WHEN a committed output file is missing, changed or left over THE `stackra gen --check` run SHALL fail
  and name it, as it does when the paths block drifts.
- **AC-004**: WHEN an app holds two Stackra members and a hand-written service THE `encore gen client` run SHALL parse
  all three services in the app folder.
- **AC-005**: WHEN git ignores a committed output file THE gen run SHALL warn `encore_output_ignored`.
- **AC-006**: WHEN the member is not inside a host app THE gen output SHALL equal `main`'s, except the tick's CronJob
  id.
- **AC-007**: WHEN two services of one Encore app run the scheduler or host one cron action THE parser SHALL accept
  their CronJobs (no "cron job with this name already defined").
- **AC-009**: WHEN the host app's package.json leaves out a runtime dependency of a member THE gen run SHALL refuse
  with `encore_host_dependency_missing` and write nothing; once it declares them all, `encore run` in the app folder
  SHALL start every service.
- **AC-008**: WHEN `encore run` migrates two Stackra databases of one app at once THE migrations SHALL succeed
  (no "duplicate key value violates unique constraint pg_authid_rolname_index").

## Success Criteria _(mandatory)_

- **SC-001**: `emit-encore-host-paths.function.test.ts`, `encore-host-paths.function.test.ts`,
  `encore-app.function.test.ts` and `encore-host-app.test.ts` prove FR-001 to FR-007 and fail when the change is
  reverted; `schedules-cron-job-id.function.test.ts`, `member-cron-job-id.function.test.ts`,
  `emit-encore-cron-jobs.function.test.ts` and the scheduler's
  `encore-cron-jobs.function.test.ts` prove FR-009; `encore-migration-sql.function.test.ts` proves FR-010;
  `encore-host-dependencies.function.test.ts` and `encore-host-app.test.ts` prove FR-011 — verified by: unit
- **SC-002**: the `encore-host-app` golden fixture freezes the output, and every other golden fixture is unchanged
  (FR-008) — verified by: unit
- **SC-003**: on box 2, a `stackra create` app restructured as one Encore app (`services/encore.app`, two Stackra
  members, one hand-written service) passes `stackra gen` and `stackra gen --check` in each member, `encore gen client`
  parses all three services, and `encore run` from the app folder answers each member's route — verified by: manual
- **SC-004**: the gen tests, typecheck, oxlint and oxfmt pass — verified by: manual

## Compatibility and migration

- A repository whose services are not inside an existing Encore app sees no change.
- A host app commits each converted member's `stackra-encore/`, `.stackra/entry/`, `.stackra/gen/` and the paths
  block of its tsconfig. A `.gitignore` that ignores `.stackra/` needs negations for these two folders; gen warns until
  it has them.
- A member that had a generated `encore.app` inside the host app loses it on its next `stackra gen`.
- The host app's package.json declares every converted member's runtime dependencies (gen names the missing ones).
- Every service's CronJobs are renamed on its next `stackra gen`: the stored-schedules tick to
  `<member>-scheduler-schedules`, each cron action's to `<member>-<cronJobId(key)>`.

## Risks

- **R-1**: Gen edits a host-owned tsconfig as text. Only the fenced block changes, the block is placed by matching
  `"paths": {` or `"compilerOptions": {`, and the result is parsed as JSON with comments in the tests.
- **R-2**: Encore's parser resolves a `#` path to the first member that has the file (EC-06). Generated Encore files
  and member code hold no Encore resources outside `stackra-encore/`, so a cross-read changes no resource; it is
  documented in ADR 0091 and the gen README.
- **R-3**: Encore resource names must be unique across the app. Each member's service, database, topics and queues
  were already named after its member key; the stored-schedules CronJob was not, and the box 2 proof failed on it
  ("cron job with this name already defined") until FR-009. Review found the same for cron actions of a package two
  members host; they carry the member too. A deployed single-member service gets the renamed CronJobs on its next
  deploy, and Encore drops the old ones; a CronJob holds no state of its own (dispatch is by the locked key, the
  schedules' watermarks are in the database). HTTP paths stay unprefixed (EC-09).

## Out of scope

- `stackra dev` running `encore run` from the host app root (ADR 0091 amendment "still open").
- Name adoption for a converted member (STA-2933) and the migration history (separate items of Window C).

## Assumptions

- A host app's tsconfig is JSON with comments, as Encore reads it, and its `paths` resolve from its folder.

## Open questions

None.

## Amendments

- 2026-11-30 · box 2 proof (Claude, STA-2932 session): two Stackra members in one app both declared the CronJob
  `scheduler-schedules` and Encore refused the app; the tick is now named after the member (FR-009, AC-007, T009).
- 2026-11-30 · box 2 proof, second run (Claude, STA-2932 session): `encore run` migrated both databases at once and
  one failed creating `stackra_system_access` (SQLSTATE 23505, not `duplicate_object`); the Encore copy now lets
  `unique_violation` pass too (FR-010, AC-008, T010).
- 2026-11-30 · box 2 proof, third run (Claude, STA-2932 session): the services built, then failed to start with
  `ERR_MODULE_NOT_FOUND` for `@stackra/app` from `services/.encore/build`: Encore resolves installed packages from the
  app folder. With the members' dependencies declared in `services/package.json` every service answered; gen now
  refuses until they are (FR-011, AC-009, T011).

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2932 session) · created from the branch diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2932 session) · clarifications complete
- 2026-11-30 · Clarified → Planned · Claude (STA-2932 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2932 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2932 session) · T001 to T011 on the branch
- 2026-11-30 · review (Claude, STA-2932 session): every cron action still had the app-wide CronJob id
  `cronJobId(key)`, so two members hosting a package with cron actions (data-maintenance, identity, tenancy and
  others) would declare the same CronJob; each is now `memberCronJobId(member, key)`, and the routes of such a
  package are documented as hosted by one member (FR-009, EC-09, AC-007, T012).
