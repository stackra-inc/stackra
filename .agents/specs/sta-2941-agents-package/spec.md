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
- ADR 0503 (Figentra Flow runs the development workflow): the decision this change amends for the gate, the trace
  and the sync; ADR 0536 records it, and ADR 0510's decision 7 and the amendment's decisions 4 and 6 are superseded
- ADR 0282 decisions 9 and 10 (project agent files; `stackra agents sync` and `check`)
- ADR 0016 (`.agents/` is the source of truth for every AI artifact)
- ADR 0528 decision 2 (the layout check reads the repository template)
- `@figentra-oss/flow` 0.11.0: `src/commands/gate.mjs`, `src/commands/trace.mjs`, `src/lib/project-assistants.mjs`,
  `src/lib/spec-check.mjs`, `src/lib/spec-status.mjs`, `src/lib/spec-parse.mjs`, `src/lib/scope-drift.mjs`,
  `src/lib/contract-drift.mjs`
- the audit `readiness-backlog.json`, item CL.3 (Stackra production-readiness drive, STA-2796)

## Impact

- **Apps touched**: apps/docs (the spec lifecycle, skills, hooks and fresh-machine pages; the architecture map; ADR 0536,
  with 0503 and 0510 marked as amended)
- **Services touched**: none
- **Packages touched**: packages/developer/agents (new: `@stackra/agents`); packages/developer/cli (`stackra spec gate`,
  `stackra spec trace`, `stackra agents sync` and `check` on the new package, the constitution path);
  packages/developer/repo-checks (the constitution at `.agents/constitution.md`; the layout template from
  `.agents/agents.yaml`); packages/developer/flow-preset (removed: its templates and vague words moved to `.agents/`)
- **Public contract change**: new package `@stackra/agents` (`.` the pure rules and projection, `./node` the runners);
  new CLI commands `spec:gate` and `spec:trace`; `agents:sync` and `agents:check` now write and check every tool's
  files, not only `.mcp.json`; `CONSTITUTION_PATHS.output` is `.agents/constitution.md`; the layout check requires
  `.agents` instead of `flow.config.json`; `@stackra/flow-preset` gets no further release;
  `flow.config.json` shrinks to the workflow blocks with `"preset": "./.agents"`
- **Cross-service events**: none
- **Tenancy and data**: none
- **Secrets**: none; `.codex/config.toml` copies `.mcp.yaml`'s `$VAR` placeholders, never a value
- **ADR needed**: yes, ADR 0536 (`apps/docs/src/docs/adr/0536-stackra-agents-owns-the-spec-gate-and-agent-sync.mdx`,
  proposed); it amends 0503 and supersedes 0510 decision 7 and the amendment's decisions 4 and 6. The number is the
  next free one after the open reservation 0535 and still needs `pnpm adr:reserve` on main before the merge
- **New dependencies**: none outside the workspace (`yaml` and `zod` from the catalog); `@figentra-oss/flow` stays,
  pinned at 0.11.0, for the workflow commands alone (ADR 0536 decision 4)
- **Deploy modes**: same in all three (developer tooling only)
- **Licence tier**: free (MIT, this repo)
- **Docs to update**: apps/docs/src/docs/agents/spec-lifecycle.mdx, apps/docs/src/docs/agents/skills.mdx,
  apps/docs/src/docs/agents/hooks.mdx, apps/docs/src/docs/runbooks/fresh-machine.mdx,
  apps/docs/src/docs/runbooks/test-infrastructure.mdx, apps/docs/src/docs/adr/0503, 0510, 0536 and the ADR index
- **Lane**: full
- **Change risk**: R2 (every pull request's `pnpm validate` runs the ported gate and trace; a rule that ported wrong
  would pass or block a spec it should not)

## Compatibility and migration

- `pnpm spec:sync` is gone; `pnpm agents:sync` and `pnpm agents:check` replace it. `pnpm spec:gate` and
  `pnpm spec:trace` keep their names and now run `stackra spec gate` and `stackra spec trace`.
- The generated agent files change one line each: their marker names `stackra agents sync` instead of `fflow sync`.
- `.flow/constitution.md` moved to `.agents/constitution.md`; the `flow-*` skills read the new path.
- Figentra Flow keeps the workflow commands the `flow-*` skills, the rules and the guard name (`fflow start`, `spec
paths|setup-plan|setup-tasks|template`, `task wave|start|done`, `plan`, `review`, `next`, `gate run|dir`, `land`,
  `clean`, `status`, `hooks run`), pinned at 0.11.0 with a minimal `flow.config.json` whose preset is `./.agents`, so
  its templates are `.agents/templates/`. `.flow/current.json` stays Flow's git-ignored pointer to the branch's spec
  folder. Porting these commands into `stackra` is STA-2790.
- `.github/workflows/fflow-approve.yml` and `fflow-baseline.yml` are removed: neither is a required check (the ruleset
  requires `Quality Gate` only) and both ran Figentra Flow's own GitHub machinery.
- `pnpm spec:linear` runs the pinned Figentra Flow's `linear` command, until its port.
- The stackra-template repository moves in its own pull request; until then it keeps Figentra Flow, and the layout
  check still reads its `flow.config.json`.

## Risks

- A rule that differs from Flow's would change which specs pass. Mitigation: the parity run below compared both tools
  on 34 merged pull requests (68 runs) and found the same problems in every one.
- Two CLIs remain until STA-2790 ports the workflow: a skill could name a Flow command Stackra replaced (`sync`,
  `gate ci`, `trace`) or one the pinned Flow lacks. Mitigation: `no-flow-install.test.mjs` (in `pnpm validate`) fails
  on either, in every skill, rule, agent, hook, `AGENTS.md`, the agents and runbook docs and the guard's messages.
- Flow reading `flow.config.json` with a preset folder that is not a Flow preset: checked on box 2 that `fflow gate
dir`, `spec paths`, `spec template`, `next` and `task wave` run, and that `spec template plan-template` prints
  `.agents/templates/plan-template.md` byte for byte.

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
- **AC-005**: THE repository SHALL hold no tracked `.flow/` file and no `packages/developer/flow-preset`, SHALL pin
  `@figentra-oss/flow` at exactly 0.11.0 with a `flow.config.json` that has no projection keys and names `./.agents` as
  its preset, and its `prepare`, `validate`, `spec:gate`, `spec:trace` and `agents:*` scripts SHALL run the `stackra`
  commands.
- **AC-006**: WHEN `stackra validate --repository` checks the layout THE check SHALL read the template from
  `.agents/agents.yaml` and fall back to `flow.config.json`'s preset in a repository still on Figentra Flow.
- **AC-007**: WHEN `stackra constitution` runs THE command SHALL write `.agents/constitution.md`.
- **AC-008**: IF an agent source names a replaced or missing `fflow` command THEN THE repository test SHALL fail,
  naming the file and the command; the sources are the skills, rules, agents and hooks, `AGENTS.md`, the agents and
  runbook docs pages and the guard's messages.

## Status history

- 2026-11-30 → Clarified (the audit item CL.3 and the issue's Done list) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Planned (plan.md) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md; built in the same branch)
- 2026-11-30 → Implementing (parity run against `fflow` 0.11.0: 68 of 68 runs the same; after review, Flow kept
  pinned for the workflow commands, ADR 0536, AC-005 revised and AC-008 added)
