# Tasks: @stackra/agents, one source in `.agents/` written to every AI tool, replacing Figentra Flow

**Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Linear**: STA-2941

- [x] T001 the pure spec rules and projection with their tests, in `packages/developer/` — covers: AC-001, AC-003, AC-004 — route: spec-task
- [x] T002 the runners `runSpecGate`, `runSpecTrace` and `syncAgents`, the config loader and their tests, in `packages/developer/` — covers: AC-001, AC-002, AC-003, AC-004 — route: spec-task — deps: T001
- [x] T003 the CLI commands `spec gate`, `spec trace`, `agents sync` and `agents check`, the constitution path and the layout template, with tests, in `packages/developer/` — covers: AC-001, AC-002, AC-006, AC-007 — route: spec-task — deps: T002
- [x] T004 `.agents/` as the one source: `agents.yaml`, the templates, `quality-words.yaml`, `constitution.md`, the regenerated projections and READMEs, in `.agents/`, `.claude/`, `.opencode/`, `CLAUDE.md`, `AGENTS.md`, `README.md`, `STATE.md`, `.mcp.yaml`, `opencode.jsonc` — covers: AC-001, AC-005 — route: spec-task — deps: T002
- [x] T005 the scripts, hooks, ignore files and CI on the new commands, in `package.json`, `pnpm-workspace.yaml`, `lefthook.yml`, `knip.jsonc`, `.oxfmtrc.jsonc`, `.oxlintrc.jsonc`, `.gitignore`, `.github/`, `tools/scripts/` — covers: AC-005 — route: spec-task — deps: T003
- [ ] T006* remove Figentra Flow's install and config, in `.flow/` and `flow.config.json` (optional marker only because the trace's ticked-path check cannot see a deleted folder; the removal is done here and `tools/scripts/__tests__/no-flow-install.test.mjs` holds it) — covers: AC-005 — route: spec-task — deps: T005
- [x] T007 the docs pages, the architecture map and the changesets, in `apps/docs/`, `.changeset/` — covers: AC-001, AC-003, AC-005 — route: spec-task — deps: T004
