# Implementation Plan: member Vitest configs load on a fresh checkout

**Spec**: `.agents/specs/sta-2939-vitest-fresh-checkout/spec.md` · **Linear**: STA-2939 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2939-vitest-fresh-checkout/spec.md`

## Summary

`@stackra/vitest-config` gains a `./generated` entry with `loadGeneratedConfig(url)`: it imports gen's
`.stackra/vitest.config.ts` at run time when it exists and otherwise returns the decorators preset rooted at the member
with the unit tier, warning once. The 110 authored member configs call it instead of importing the generated file
statically. Gen keeps that form (its `mergesGenerated` already matches the literal path) and names it in the Vitest
`shim_authored` fix. A root `vitest.config.ts` lists the member configs as projects, and `.vscode/settings.json` points
the Vitest extension at it.

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/tooling/vitest` (`@stackra/vitest-config`), `packages/developer/gen` (`@stackra/gen`), the
  repository root
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); throwaway members under the OS temp folder
- **Storage**: none
- **Runtime target**: node

## Constitution Check

| Law                                   | Result | Note                                                       |
| ------------------------------------- | ------ | ---------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | members already depend on `@stackra/vitest-config`         |
| Secrets (ADR 0009)                    | PASS   | none                                                       |
| Security                              | PASS   | reads one local path; no network                           |
| HTTP and events                       | N/A    | no route, header or event changes                          |
| Tenancy                               | N/A    | no tenant data                                             |
| Delegation                            | PASS   | one session, one branch                                    |
| Not built yet (ADR 0011)              | PASS   | nothing announced unbuilt                                  |
| Test placement (ADR 0022)             | PASS   | tests sit in `__tests__/` beside each changed file         |
| Versions and catalogs                 | PASS   | the root `vitest` is `catalog:quality`, no new catalog     |
| Deploy modes (ADR 0076)               | N/A    | developer tooling                                          |
| Licence tier (ADR 0077)               | PASS   | free                                                       |
| Docs and ADRs                         | PASS   | README, runbook and changesets; within ADR 0295 decision 5 |

## Deploy modes

| Mode       | Behaviour                     |
| ---------- | ----------------------------- |
| SaaS       | unchanged (developer tooling) |
| On-prem    | unchanged                     |
| Air-gapped | unchanged                     |

## Correctness properties

- **P-001**: for every member folder, `loadGeneratedConfig(url)` returns the generated config when `url` exists and otherwise the stand-in rooted at the member, warning at most once per member — Validates: FR-001, FR-002
- **P-002**: for every authored member `vitest.config.ts` in the repository, no static import of `./.stackra/vitest.config` remains — Validates: FR-003
- **P-003**: for every authored root `vitest.config.ts` that names `./.stackra/vitest.config(.ts)`, gen keeps it; a refused one's Vitest fix names `loadGeneratedConfig` — Validates: FR-004
- **P-004**: for every checkout with no `.stackra/` folder, the root config lists each authored member config as a project — Validates: FR-005

## Architecture overview

The member config keeps its `mergeConfig(generated, ...)` shape; only how `generated` is obtained changes. The loader
imports the generated file by URL at run time, so Vite's config bundler never tries to resolve it before it exists.

## Components and responsibilities

- `loadGeneratedConfig` (`packages/tooling/vitest/src/functions/load-generated-config.function.ts`): the loader.
- `./generated` entry (`packages/tooling/vitest/src/generated.ts`, `package.json` exports).
- `generate` (`packages/developer/gen/src/node/functions/generate.function.ts`): the Vitest `shim_authored` fix text.
- Root `vitest.config.ts`, `.vscode/settings.json`, root `package.json` (`vitest` devDependency).

## Files and folders

```text
vitest.config.ts                                   (new) root projects config
.vscode/settings.json                              Vitest extension settings
package.json, pnpm-lock.yaml                       root vitest devDependency
packages/tooling/vitest/src/functions/load-generated-config.function.ts   (new)
packages/tooling/vitest/src/generated.ts           (new) entry
packages/tooling/vitest/src/__tests__/generated.test.ts                   (new)
packages/tooling/vitest/package.json, README.md
packages/developer/gen/src/node/functions/generate.function.ts
packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts
packages/*/*/vitest.config.ts (110 members)
apps/docs/src/docs/runbooks/runway.mdx
.changeset/vitest-fresh-checkout.md
```

## Data models and migrations

none

## Contracts

- `@stackra/vitest-config/generated`: `loadGeneratedConfig(url: URL, warn?: (message: string) => void):
Promise<ViteUserConfig>` (new).
- Gen's `shim_authored` refusal for `vitest.config.ts`: same code and subject, new fix text.

## Error handling

A generated file that exists but fails to import throws as before (the loader does not swallow it). A missing file is
not an error: the stand-in and one warning on standard error.

## Security and tenancy

No data is read beyond the existence of one local file; the warning carries only that path.

## Testing strategy

- AC-001, AC-002, AC-003: `packages/tooling/vitest/src/__tests__/generated.test.ts` (Vitest's `resolveConfig` on
  throwaway members).
- AC-004, AC-005: `packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts`.
- AC-006: `vitest list` at the root of a fresh clone of the branch, with no gen and no build (manual, box 2).
- Revert check: with the stand-in removed two loader tests fail; with the previous `generate.function.ts` the fix-text
  test fails.

## Rollout

A minor changeset for `@stackra/vitest-config`, a patch for `@stackra/gen`. Member configs change in the same commit,
inside the repository, where `@stackra/vitest-config` resolves from source.

## Delegation and risk plan

One session, one branch in core. stackra-template has no authored config with the static import, so it needs no change.

## ADRs

ADR 0295 (decision 5), ADR 0182, ADR 0022: all Accepted.

## Docs

`packages/tooling/vitest/README.md`, `apps/docs/src/docs/runbooks/runway.mdx`, `.changeset/vitest-fresh-checkout.md`.

## Complexity tracking

none
