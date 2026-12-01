# Implementation Plan: gen writes the Encore services of a member of an existing multi-member Encore app, committed

**Spec**: `.agents/specs/sta-2932-encore-host-app/spec.md` · **Linear**: STA-2932 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2932-encore-host-app/spec.md`

## Summary

`encoreApp` looks for an `encore.app` between the member and the repository root. When it finds one, the member is a
service of that host app: no member `encore.app`, no runway id, and its one file is the host's tsconfig.json with the
paths block (`encoreHostPaths` reads every host member's package.json `imports`, `emitEncoreHostPaths` places the
block as text). `generate` then treats the Encore output as committed (`ENCORE_HOST_COMMITTED`), so `--check` fails on
a missing file there; it deletes a leftover in `stackra-encore/` and a generated member `encore.app`, refuses an
authored one, and warns when git ignores the committed output (`encoreOutputIgnored`).

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/developer/gen` (`@stackra/gen`), `apps/docs`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); temp trees under `.cache/`; the golden harness
- **Storage**: none
- **Runtime target**: `emitEncoreHostPaths` and the constants are isomorphic; the rest is node

## Constitution Check

| Law                                   | Result | Note                                                                   |
| ------------------------------------- | ------ | ---------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | gen only; core stays pure, node reads files and runs git               |
| Secrets (ADR 0009)                    | N/A    | no secret is read or named                                             |
| Security                              | PASS   | `git check-ignore` with fixed arguments, no shell                      |
| HTTP and events                       | N/A    | no route, header or event changes                                      |
| Tenancy                               | N/A    | no tenant data                                                         |
| Delegation                            | PASS   | one session, one branch                                                |
| Not built yet (ADR 0011)              | PASS   | nothing from the table                                                 |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/` beside each changed file                         |
| Versions and catalogs                 | PASS   | no dependency added                                                    |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                      |
| Licence tier (ADR 0077)               | PASS   | free                                                                   |
| Docs and ADRs                         | PASS   | ADR 0091 amendment, gen README and AGENTS.md, golden README, changeset |

## Deploy modes

| Mode       | Behaviour                                                                 |
| ---------- | ------------------------------------------------------------------------- |
| SaaS       | Encore Cloud builds the host app from git with the committed output       |
| On-prem    | the same committed output; `encore build docker` from the host app folder |
| Air-gapped | same as on-prem                                                           |

## Correctness properties

- **P-001**: for every host app, every host member's run writes the same tsconfig content — Validates: FR-002
- **P-002**: `emitEncoreHostPaths(emitEncoreHostPaths(t, p), p) === emitEncoreHostPaths(t, p)`, and the result parses
  as JSON once whole-line comments are dropped — Validates: FR-002, EC-03
- **P-003**: for a host member, a clean run followed by `check` reports nothing; removing or changing any committed
  output file makes `check` report it — Validates: FR-004, FR-005
- **P-004**: for a member outside a host app, every golden fixture's output is unchanged — Validates: FR-008
- **P-005**: two members never share a CronJob id, so Encore accepts the app — Validates: FR-009
  (for member keys `a` and `b` that differ in kebab case and every locked key `k`,
  `memberCronJobId(a, k) !== memberCronJobId(b, k)` and `schedulesCronJobId(a) !== schedulesCronJobId(b)`; the emitted
  CronJobs, the manifest collision check and `encoreCronJobs(member)` call these same functions)

## Architecture overview

```text
generate(root)
 ├─ encoreApp(root, service) ── hostOf(root, repository) ─┬─ none: encore.app from providers.encore.app (as before)
 │                                                        └─ host: encoreHostPaths(root, host)
 │                                                               ├─ encoreHostMembers(host)  (package.json + defineService)
 │                                                               └─ emitEncoreHostPaths(tsconfig, paths) → ../tsconfig.json
 ├─ encore_app_nested (authored member encore.app)
 ├─ write(root, files, check, committedIn(host))   (ENCORE_HOST_COMMITTED + ../tsconfig.json)
 ├─ staleEncore(root, files, check)                (stackra-encore leftovers, generated member encore.app)
 └─ encoreOutputIgnored(root, paths)               (warning, git check-ignore)
```

## Components and responsibilities

- `ENCORE_HOST_PATHS_MARKERS` (gen core): the two comment lines of the block.
- `ENCORE_HOST_COMMITTED` (gen core): the committed output folders of a host member.
- `emitEncoreHostPaths` (gen core): places or replaces the block in tsconfig text.
- `encoreHostMembers` (gen node): the host members of an app.
- `encoreHostPaths` (gen node): the host tsconfig file and its refusals.
- `encoreApp` (gen node): finds the host app and returns `host`.
- `encoreOutputIgnored` (gen node): the ignore warning.
- `encoreHostDependencies` (gen node): the refusal for a member dependency the app's package.json leaves out.
- `encoreMigrationSql` (gen core): the Encore copy of a migration also lets a role creation race pass.
- `schedulesCronJobId` (gen core, exported): the member's stored-schedules CronJob id, used by `emitEncoreCronJobs`,
  `buildManifest` and `encoreCronJobs(member)` of `@stackra/scheduler`.
- `generate` (gen node): committed check, leftovers, nested `encore.app`.

## Files and folders

```text
packages/developer/gen/
├── AGENTS.md
├── README.md
├── __golden__/
│   ├── README.md
│   └── encore-host-app/{input,expected,refusals.json.golden}
└── src/
    ├── core/
    │   ├── constants/
    │   │   ├── encore-host-committed.constant.ts
    │   │   └── encore-host-paths-markers.constant.ts
    │   └── functions/
    │       ├── emit-encore-host-paths.function.ts
    │       └── __tests__/emit-encore-host-paths.function.test.ts
    └── node/
        ├── __tests__/
        │   ├── encore-host-app.test.ts
        │   └── golden.test.ts
        └── functions/
            ├── encore-app.function.ts
            ├── encore-host-members.function.ts
            ├── encore-host-paths.function.ts
            ├── encore-output-ignored.function.ts
            ├── generate.function.ts
            └── __tests__/
                ├── encore-app.function.test.ts
                └── encore-host-paths.function.test.ts
apps/docs/src/docs/adr/0091-generated-encore-app-in-stackra-folder.mdx
.changeset/gen-encore-host-app.md
```

## Data models and migrations

none

## Contracts

- `encoreApp(root, service)` returns `{ errors, files, host? }`; `host` is the host app folder.
- The paths block: `// stackra gen: …` begin and end lines inside `compilerOptions.paths`, one entry per `#` key, its
  targets one per line, relative to the app.
- Findings: `encore_host_tsconfig` (refusal, file `../tsconfig.json`), `encore_app_nested` (refusal, file
  `encore.app`), `encore_host_dependency_missing` (refusal, file `../package.json`, subject: the missing names), `encore_output_ignored` (warning, file: the first ignored path).

## Error handling

The two refusals stop the run before anything is written, like every gen refusal. The warning never stops writing.
`git check-ignore` failing for any reason but "nothing ignored" gives no warning.

## Security and tenancy

No tenant data. Gen runs `git` with an argument list (no shell) on paths it generated.

## Testing strategy

- AC-001, AC-002: `encore-app.function.test.ts`, `encore-host-paths.function.test.ts`,
  `emit-encore-host-paths.function.test.ts`, the `encore-host-app` golden fixture.
- AC-003: `encore-host-app.test.ts` (missing, changed, leftover, drifted, nested `encore.app`).
- AC-004: the box 2 proof (`encore gen client`, `encore run`).
- AC-005: `encore-host-app.test.ts` (`git init` with `.stackra/` ignored).
- AC-006: every other golden fixture unchanged but for the tick's CronJob id.
- AC-007: `schedules-cron-job-id.function.test.ts`, `emit-encore-cron-jobs.function.test.ts`, the scheduler's
  `encore-cron-jobs.function.test.ts`, and the box 2 proof.
- AC-009: `encore-host-dependencies.function.test.ts`, `encore-host-app.test.ts`, and the box 2 proof.
- AC-008: `encore-migration-sql.function.test.ts` and the box 2 proof (`encore run` migrates both databases).

## Rollout

Minor changesets for `@stackra/gen` and `@stackra/scheduler`. A member inside an existing Encore app is
converted one at a time: run `stackra gen`, commit the output and the tsconfig block, declare the member's
dependencies in the app's package.json. Every service's CronJobs are renamed on its next gen and deploy (the
stored-schedules tick and each cron action, now after the member); Encore drops the old ones, and dispatch is by
the locked key, so nothing is lost. A package whose actions expose routes is hosted by one member of the app.
