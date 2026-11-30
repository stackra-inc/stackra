# Feature Specification: @stackra/agents, one source in `.agents/` written to every AI tool, replacing Figentra Flow

**Feature Branch**: `figentra/sta-2941-agents-package`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: big

**Approver**: the CTO (Idris), under the owner's delegation for the Stackra production-readiness drive

**Linear**: STA-2941

**Clarifications status**: complete

**Input**: Stackra kept one hand copy of its agent files per AI tool and depended on the external Figentra Flow
(`@figentra-oss/flow` 0.11.0, `.flow/`, `flow.config.json`, `packages/developer/flow-preset`) for its spec gate, its
trace and the sync that writes `.claude/` and `.opencode/`. The owner wants one Stackra-owned package that holds the
agents, rules, skills, templates, specs, MCP servers and model routing in `.agents/` and writes each tool's files from
them, with the gate and the trace ported (not wrapped) so CI keeps the same rules.

### Sources

- ADR 0502 (spec tiers and approval stops): the rules the gate keeps unchanged
- ADR 0503 (Figentra Flow runs the development workflow): the decision this change supersedes for the gate, the trace
  and the sync
- ADR 0282 decisions 9 and 10 (project agent files; `stackra agents sync` and `check`)
- ADR 0016 (`.agents/` is the source of truth for every AI artifact)
- ADR 0528 decision 2 (the layout check reads the repository template)
- `@figentra-oss/flow` 0.11.0: `src/commands/gate.mjs`, `src/commands/trace.mjs`, `src/lib/project-assistants.mjs`,
  `src/lib/spec-check.mjs`, `src/lib/spec-status.mjs`, `src/lib/spec-parse.mjs`, `src/lib/scope-drift.mjs`,
  `src/lib/contract-drift.mjs`
- the audit `readiness-backlog.json`, item CL.3 (Stackra production-readiness drive, STA-2796)

## Impact

- **Apps touched**: apps/docs (the spec lifecycle, skills, hooks and fresh-machine pages; the architecture map)
- **Services touched**: none
- **Packages touched**: packages/developer/agents (new: `@stackra/agents`); packages/developer/cli (`stackra spec gate`,
  `stackra spec trace`, `stackra agents sync` and `check` on the new package, the constitution path);
  packages/developer/repo-checks (the constitution at `.agents/constitution.md`; the layout template from
  `.agents/agents.yaml`); packages/developer/flow-preset (removed: its templates and vague words moved to `.agents/`)
- **Public contract change**: new package `@stackra/agents` (`.` the pure rules and projection, `./node` the runners);
  new CLI commands `spec:gate` and `spec:trace`; `agents:sync` and `agents:check` now write and check every tool's
  files, not only `.mcp.json`; `CONSTITUTION_PATHS.output` is `.agents/constitution.md`; the layout check requires
  `.agents` instead of `flow.config.json`; `@stackra/flow-preset` gets no further release
- **Cross-service events**: none
- **Tenancy and data**: none
- **Secrets**: none; `.codex/config.toml` copies `.mcp.yaml`'s `$VAR` placeholders, never a value
- **ADR needed**: yes, a new ADR superseding ADR 0503 for the gate, the trace and the sync; the draft is `adr-draft.md`
  in this folder until its number is reserved
- **New dependencies**: none outside the workspace (`yaml` and `zod` from the catalog); `@figentra-oss/flow` removed
- **Deploy modes**: same in all three (developer tooling only)
- **Licence tier**: free (MIT, this repo)
- **Docs to update**: apps/docs/src/docs/agents/spec-lifecycle.mdx, apps/docs/src/docs/agents/skills.mdx,
  apps/docs/src/docs/agents/hooks.mdx, apps/docs/src/docs/runbooks/fresh-machine.mdx
- **Lane**: full
- **Change risk**: R2 (every pull request's `pnpm validate` runs the ported gate and trace; a rule that ported wrong
  would pass or block a spec it should not)

## Compatibility and migration

- `pnpm spec:sync` is gone; `pnpm agents:sync` and `pnpm agents:check` replace it. `pnpm spec:gate` and
  `pnpm spec:trace` keep their names and now run `stackra spec gate` and `stackra spec trace`.
- The generated agent files change one line each: their marker names `stackra agents sync` instead of `fflow sync`.
- `.flow/constitution.md` moved to `.agents/constitution.md`; the `flow-*` skills read the new path.
- `.github/workflows/fflow-approve.yml` and `fflow-baseline.yml` are removed: neither is a required check (the ruleset
  requires `Quality Gate` only) and both ran Figentra Flow's own GitHub machinery.
- `pnpm spec:linear` runs Figentra Flow's `linear` command at the pinned 0.11.0 through `pnpm dlx`, until its port.
- The stackra-template repository moves in its own pull request; until then it keeps Figentra Flow, and the layout
  check still reads its `flow.config.json`.

## Risks

- A rule that differs from Flow's would change which specs pass. Mitigation: the parity run below compared both tools
  on 34 merged pull requests (68 runs) and found the same problems in every one.
- Figentra's own agents still run Flow's workflow commands (`fflow start`, `land`, `task`) from their machines; those
  are not part of this repository's contract any more.

## Acceptance criteria

- **AC-001**: WHEN `stackra agents sync` runs THE command SHALL write each assistant's agents, the skill, hook and
  template links, the reviewer list, `CLAUDE.md`, `.mcp.json` and, where their folders exist, Cursor's rules and
  Codex's config from `.agents/`, each generated file carrying a marker that names its source.
- **AC-002**: IF a generated file drifted THEN THE `stackra agents check` command SHALL fail with one row per
  file and write nothing, as it SHALL for a hand-written file in a generated file's place or a broken source.
- **AC-003**: WHEN `stackra spec gate ci` runs THE gate SHALL report the problems `fflow gate ci` 0.11.0 reported for
  the same diff, with Flow's install check replaced by the agent-file check.
- **AC-004**: WHEN `stackra spec trace ci` runs THE trace SHALL report the problems `fflow trace ci` 0.11.0 reported
  for the same diff.
- **AC-005**: THE repository SHALL hold no `.flow/` folder, no `flow.config.json`, no `@figentra-oss/flow` dependency
  or catalog entry and no `packages/developer/flow-preset`, and its `prepare`, `validate` and `spec:*` scripts SHALL
  run the `stackra` commands.
- **AC-006**: WHEN `stackra validate --repository` checks the layout THE check SHALL read the template from
  `.agents/agents.yaml` and fall back to `flow.config.json`'s preset in a repository still on Figentra Flow.
- **AC-007**: WHEN `stackra constitution` runs THE command SHALL write `.agents/constitution.md`.

## Status history

- 2026-11-30 → Clarified (the audit item CL.3 and the issue's Done list)
- 2026-11-30 → Planned (plan.md)
- 2026-11-30 → Tasked (tasks.md; built in the same branch)
- 2026-11-30 → Implementing (parity run against `fflow` 0.11.0: 68 of 68 runs the same)
