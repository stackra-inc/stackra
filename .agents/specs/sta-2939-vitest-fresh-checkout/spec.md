# Feature Specification: member Vitest configs load on a fresh checkout

**Feature Branch**: `figentra/sta-2939-vitest-fresh-checkout`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2939

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: The production-readiness audit of 26 November (item CL.1) found that 110 members' `vitest.config.ts` import
`./.stackra/vitest.config` statically. That file is gitignored and exists only after `stackra gen` ran in the member,
so on a fresh clone `vitest` in a member fails to load its config, and the VS Code Vitest extension reports that it
could not load some configs (and, with over 100 configs, more than its default limit). Turbo's `test` task runs gen
first, so CI is not affected; people and editors are.

### Sources

- FR-001, FR-002: `packages/tooling/vitest/src/functions/load-generated-config.function.ts`,
  `packages/tooling/vitest/src/generated.ts`, `packages/tooling/vitest/package.json` (the `./generated` entry); ADR 0295
  (decision 5: gen writes every tool file into `.stackra/`); ADR 0182 (test tiers)
- FR-003: the 110 authored `packages/*/*/vitest.config.ts` and `apps/*`/`workers/*` member configs on `main` that import
  `./.stackra/vitest.config`
- FR-004: `packages/developer/gen/src/node/functions/generate.function.ts` (`mergesGenerated`, the `shim_authored`
  refusal); STA-1296, STA-1297
- FR-005: the root `vitest.config.ts`, `.vscode/settings.json`, root `package.json`
- FR-001 to FR-005: the production-readiness audit of 26 November (item CL.1), the branch's diff against `main` and its
  tests

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: none (the docs runbook text only)
- **Services touched**: none
- **Packages touched**: packages/tooling/vitest (new `./generated` entry), packages/developer/gen (refusal fix text),
  and the authored `vitest.config.ts` of 110 members (test configuration only, not shipped);
  those members: `packages/application/achievements`, `packages/application/actions`, `packages/application/ai`,
  `packages/application/clients`, `packages/application/registry`, `packages/application/rules`,
  `packages/application/segments`, `packages/commerce/fiscal`, `packages/commerce/ledger`,
  `packages/commerce/loyalty-kit`, `packages/commerce/money`, `packages/commerce/payments`,
  `packages/commerce/pricing`, `packages/commerce/shipping`, `packages/communication/integrations`,
  `packages/communication/notifications`, `packages/communication/versioning`, `packages/communication/webhooks`,
  `packages/cross-cutting/analytics`, `packages/cross-cutting/seo`, `packages/data/assets`, `packages/data/content`,
  `packages/data/database`, `packages/data/data-maintenance`, `packages/data/data-transfer`,
  `packages/data/documents`, `packages/data/filesystem`, `packages/data/media`, `packages/data/model`,
  `packages/data/reports`, `packages/data/search`, `packages/data/state-machine`, `packages/data/storage`,
  `packages/design-system/icons`, `packages/design-system/showcase`, `packages/design-system/tokens`,
  `packages/design-system/ui`, `packages/developer/brand-kit`, `packages/developer/cli`,
  `packages/developer/coding-standard`, `packages/developer/devtools-kit`, `packages/developer/mcp`,
  `packages/developer/renderers`, `packages/developer/repo-checks`, `packages/developer/runway`,
  `packages/developer/skills`, `packages/developer/vite-plugin`, `packages/experience/builder`,
  `packages/experience/collaboration`, `packages/experience/experience`, `packages/experience/native-card-terminal`,
  `packages/experience/native-cash-drawer`, `packages/experience/native-customer-display`,
  `packages/experience/native-receipt-printer`, `packages/experience/native-scale`,
  `packages/experience/native-share`, `packages/experience/native-spotlight`, `packages/experience/navigation`,
  `packages/experience/panel`, `packages/experience/peripherals`, `packages/experience/platform`,
  `packages/experience/shortcuts`, `packages/foundation/calendar`, `packages/foundation/config`,
  `packages/foundation/container`, `packages/foundation/contracts`, `packages/foundation/errors`,
  `packages/foundation/events`, `packages/foundation/i18n`, `packages/foundation/logger`,
  `packages/foundation/market-packs`, `packages/foundation/support`, `packages/foundation/transport`,
  `packages/foundation/validation`, `packages/infrastructure/infra-aws`, `packages/infrastructure/infra-aws-runtime`,
  `packages/infrastructure/infra-cloudflare`, `packages/infrastructure/infra-gcp`,
  `packages/infrastructure/infra-github`, `packages/infrastructure/infra-identity`,
  `packages/infrastructure/infra-mobile`, `packages/infrastructure/infra-observability`,
  `packages/infrastructure/infra-tools`, `packages/runtime/app`, `packages/runtime/cache`, `packages/runtime/devices`,
  `packages/runtime/locking`, `packages/runtime/outbox`, `packages/runtime/queue`, `packages/runtime/realtime`,
  `packages/runtime/sandbox`, `packages/runtime/scheduler`, `packages/runtime/workflow`,
  `packages/security/access-log`, `packages/security/consent`, `packages/security/csp`,
  `packages/security/entitlements`, `packages/security/iam`, `packages/security/identity`,
  `packages/security/licensing`, `packages/security/privacy`, `packages/security/scope`, `packages/security/tenancy`,
  `packages/state/coordinator`, `packages/state/feature-flags`, `packages/state/query`, `packages/state/settings`,
  `packages/state/state`, `packages/state/theming`.
- **Public contract change**: additive. `@stackra/vitest-config` gains the `./generated` export with
  `loadGeneratedConfig(url, warn?)`. Gen's `shim_authored` fix text for Vitest changes; its code and subject do not.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: none; the loader reads one local file path and prints one warning naming that path.
- **Secrets**: none
- **ADR needed**: no (ADR 0295 decision 5 already has authored root configs merge gen's; this only loads it at run time)
- **New dependencies**: none new to the repository; the root adds `vitest` from the existing `catalog:quality`
- **Deploy modes**: same in all three (developer tooling only)
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `packages/tooling/vitest/README.md` (the `./generated` row and how a member merges gen's config),
  `apps/docs/src/docs/runbooks/runway.mdx` (Vitest in the editor), a minor changeset for `@stackra/vitest-config` and a
  patch for `@stackra/gen`
- **Lane**: full (a new package entry)
- **Change risk**: R1 (developer tooling; CI keeps running gen before tests)

## Glossary _(full lane)_

- **Generated config**: a member's `.stackra/vitest.config.ts`, written by `stackra gen` (the role preset, the coverage
  gate, the unit tier and the generated setup file).
- **Stand-in**: what `loadGeneratedConfig` returns when the generated config is missing: the decorators preset rooted at
  the member, with the unit tier and no setup file.
- **Root projects config**: the repository root `vitest.config.ts`, whose `test.projects` are the members' configs.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A member's tests load on a fresh clone (Priority: P1)

A developer clones Stackra, installs and runs `vitest` in a member before running `pnpm gen`. The config loads, the
pure tests run, and one warning says that gen has not run and what to run.

**Independent Test**: a throwaway member with no `.stackra/` whose `vitest.config.ts` uses `loadGeneratedConfig`,
resolved by Vitest's own `resolveConfig`.

**Acceptance Scenarios**:

1. **Given** a member with no `.stackra/`, **When** Vitest loads its config, **Then** it loads with the member as root,
   the unit tier's include and exclude, no setup file, and one warning naming `pnpm gen`.
2. **Given** a member where gen has run, **When** Vitest loads its config, **Then** it gets gen's config and no warning.

---

### User Story 2 - The editor loads one config (Priority: P1)

A developer opens the repository in VS Code with the Vitest extension. It loads the root projects config, which lists
every member config, instead of 120 separate configs.

**Independent Test**: `vitest list` at the root of a checkout with no `.stackra/` folder lists every member project.

---

### User Story 3 - gen keeps and explains the new form (Priority: P2)

`stackra gen` keeps an authored config that loads the generated config through `loadGeneratedConfig`, and when it
refuses an authored config that does not merge gen's, its fix shows that form.

**Independent Test**: `generate` on a fixture member with each authored config.

### Edge Cases

- **EC-01**: A config loaded twice in one process (projects, watch) warns once per member.
- **EC-02**: A test that needs the generated setup (wiring, registrations, `#stackra/*`) still fails before gen has
  run; the warning names `pnpm gen` so the cause is clear.
- **EC-03**: A member without an authored root config (gen writes its shim) has no config before gen and is not a
  project until then.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: THE `@stackra/vitest-config/generated` entry SHALL export `loadGeneratedConfig(url, warn?)`, which SHALL
  return the default export of the file at `url` when it exists.
- **FR-002**: WHEN the file at `url` is missing `loadGeneratedConfig` SHALL return the decorators preset with `root` set
  to the member folder, the unit tier's include and exclude and no setup file, and SHALL warn once per member with a
  message naming the missing path and `pnpm gen`.
- **FR-003**: Every authored member `vitest.config.ts` in the repository SHALL merge gen's config through
  `loadGeneratedConfig(new URL("./.stackra/vitest.config.ts", import.meta.url))` instead of a static import.
- **FR-004**: `stackra gen` SHALL keep an authored root `vitest.config.ts` in that form, and its `shim_authored` fix for
  Vitest SHALL name `loadGeneratedConfig` and `@stackra/vitest-config/generated`.
- **FR-005**: THE repository root SHALL carry one Vitest config whose projects are the member configs, and
  `.vscode/settings.json` SHALL point the Vitest extension at it (`vitest.rootConfig`, `vitest.maximumConfigs`) and
  pass `--conditions=@stackra/source` so the configs read workspace packages from source.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a member has no `.stackra/vitest.config.ts` THE member config SHALL load through Vitest with the
  stand-in and one warning.
- **AC-002**: WHEN the generated config exists THE loader SHALL return it without a warning.
- **AC-003**: WHEN a static gen import has no file THE member config SHALL fail to load (the guarded bug: a
  member config that imports `./.stackra/vitest.config` statically while the file is missing).
- **AC-004**: WHEN an authored config uses `loadGeneratedConfig` THE generator SHALL keep it and report no error
  (an authored root `vitest.config.ts` that loads gen's config that way).
- **AC-005**: WHEN gen refuses an authored root `vitest.config.ts` THE fix SHALL name `loadGeneratedConfig`.
- **AC-006**: WHEN no member has a `.stackra/` folder THE root config SHALL list every member project.

## Success Criteria _(mandatory)_

- **SC-001**: `packages/tooling/vitest/src/__tests__/generated.test.ts` proves FR-001 and FR-002 and fails when the
  stand-in is removed — verified by: unit
- **SC-002**: `packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts` proves FR-004 and fails on
  the previous `generate.function.ts` — verified by: unit
- **SC-003**: `vitest list` at the root of a fresh clone with no `.stackra/` and no build lists every member project —
  verified by: manual
- **SC-004**: the `@stackra/vitest-config` and `@stackra/gen` tests, typecheck, oxlint and oxfmt pass — verified by:
  manual

## Compatibility and migration

- A member config that still imports `./.stackra/vitest.config` statically keeps working once gen has run; it only
  fails before gen, as before.
- `@stackra/vitest-config` consumers outside this repository may adopt `./generated` when they move to the release
  that carries it; nothing else changes for them.
- `pnpm test` still runs gen and the builds first through turbo, so CI behaves as before.

## Risks

- **R-1**: Before gen, a test that needs the generated setup fails with its own error rather than a config error; the
  warning names `pnpm gen` to make the cause plain.
- **R-2**: The root `vitest` resolves its own Vite peer set; member configs import `vitest/config` from their own
  install. Both are `catalog:quality` (5.0.5), so the config helpers agree.

## Out of scope

- Running gen on install (`prepare`): gen needs the built CLI, which a fresh install does not have.
- The knip step's gen run in CI, which still reads gen's `.stackra/` files as entries.
- stackra-template: it has no authored member config that imports `./.stackra/vitest.config` (its members use gen's
  shim; its console config uses the React preset directly).

## Assumptions

- The VS Code Vitest extension honours `vitest.rootConfig`, `vitest.maximumConfigs` and `vitest.nodeExecArgs`.

## Open questions

None.

## Amendments

None.

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2939 session) · created from the branch's diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2939 session) · clarifications complete
- 2026-11-30 · Clarified → Planned · Claude (STA-2939 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2939 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2939 session) · T001 to T007 on the branch
