# Implementation Plan: `functions/` and `constants/` are app src groups, as in a module

**Spec**: `.agents/specs/sta-2937-app-functions-constants-groups/spec.md` · **Linear**: STA-2937 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2937-app-functions-constants-groups/spec.md`

## Summary

`APP_GROUPS`, the one table of an app's `src/` groups, gains `functions` and `constants`, the rows the module table
already has. The generated structure page, the `workspace-layout` rule and ADR 0294 follow it. Gen and
`stackra validate` hold no app group list of their own, so the rows are all they need; a gen test pins that an app with
both groups generates clean.

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/developer/repo-checks`, `packages/developer/flow-preset`, `packages/developer/gen` (test),
  `apps/docs` (ADR and generated page)
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022)
- **Storage**: none
- **Runtime target**: node (developer tooling)

## Constitution Check

| Law                                   | Result | Note                                                      |
| ------------------------------------- | ------ | --------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | data rows in repo-checks; no new import                   |
| Secrets (ADR 0009)                    | N/A    | no secret is read or named                                |
| Security                              | N/A    | a layout standard only                                    |
| HTTP and events                       | N/A    | no route, header or event changes                         |
| Tenancy                               | N/A    | no data                                                   |
| Delegation                            | PASS   | one session, one branch                                   |
| Not built yet (ADR 0011)              | PASS   | nothing from the table                                    |
| Test placement (ADR 0022)             | PASS   | tests sit in `__tests__/` beside the changed code         |
| Versions and catalogs                 | PASS   | no dependency added                                       |
| Deploy modes (ADR 0076)               | PASS   | development-time only                                     |
| Licence tier (ADR 0077)               | PASS   | free                                                      |
| Docs and ADRs                         | PASS   | ADR 0294 amended; structure page regenerated; a changeset |

## Deploy modes

| Mode       | Behaviour                       |
| ---------- | ------------------------------- |
| SaaS       | same layout standard everywhere |
| On-prem    | same                            |
| Air-gapped | same                            |

## Correctness properties

- **P-001**: for each of `function` and `constant`, `groupsFor` names exactly one module group and one app group, and they have the same name — Validates: FR-001
- **P-002**: an app holding both groups generates with no error, idempotently — Validates: FR-004

## Architecture overview

`APP_GROUPS` (`structureGroups` rows) is read by `groupsFor` and by `renderStructureDoc`, which writes
`standards/structure.mdx`. The rule text is authored in the preset, shaped by the override and rendered into
`.agents/rules/` by `fflow sync`; `fflow update` records the preset digest in `.flow/lock.json`.

## Components and responsibilities

- `APP_GROUPS` (`packages/developer/repo-checks/src/node/constants/app-groups.constant.ts`): the two rows.
- The `workspace-layout` rule: the app groups line.
- ADR 0294: the amendment note and the decision 14 row.

## Files and folders

```text
packages/developer/repo-checks/package.json
packages/developer/repo-checks/src/node/constants/app-groups.constant.ts
packages/developer/repo-checks/src/node/functions/__tests__/structure-lookups.test.ts
packages/developer/gen/src/node/functions/__tests__/generate.function.test.ts
packages/developer/flow-preset/preset/rules/workspace-layout.md
.flow/overrides/rules/workspace-layout.md
.agents/rules/workspace-layout.md
.flow/lock.json
apps/docs/src/docs/adr/0294-programming-model-v3-grammar-folders-identities-and-naming.mdx
apps/docs/src/docs/standards/structure.mdx
.changeset/app-functions-constants-groups.md
```

## Data models and migrations

none

## Contracts

- `APP_GROUPS: readonly StructureGroup[]` gains `{ group: "functions", suffixes: ["function"] }` and
  `{ group: "constants", suffixes: ["constant"] }`; the type is unchanged.

## Error handling

none

## Security and tenancy

none

## Testing strategy

- AC-001: `structure-lookups.test.ts` ("functions/ and constants/ are app groups as well as module groups…"); fails
  with `APP_GROUPS` reverted.
- AC-002: `generate.function.test.ts` ("generate's app groups functions/ and constants/ (STA-2937)").
- AC-003: `stackra validate --only structure` on the branch (0 findings; `apps/mobile` holds both groups).
- AC-004: `stackra structure` output equals the committed page.

## Rollout

Minor changesets for `@stackra/repo-checks` and `@stackra/flow-preset`. The template repository's `AGENTS.md` and
workspace-layout rule change in their own PR.

## Delegation and risk plan

One session, one branch. Change risk R1.

## ADRs

ADR 0294 (decisions 13 and 14; amendment of 2026-11-30).

## Docs

ADR 0294, `standards/structure.mdx`, the `workspace-layout` rule, `.changeset/app-functions-constants-groups.md`.

## Complexity tracking

none
