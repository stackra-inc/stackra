# `.agents/` — the source of truth for every AI artifact

One canonical tree, projected into each AI tool's own files by `stackra agents sync` (`pnpm agents:sync`,
@stackra/agents, ADR 0016 as amended by STA-2941). Edit here; never edit the
projection ([ADR 0016](../apps/docs/src/docs/adr/0016-agents-source-of-truth.mdx)).

| Entry                     | Holds                                                         | Projected to                                                             |
| ------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`rules/`](rules)         | always-on and file-scoped repository rules                    | listed in the root `AGENTS.md`; Cursor rules where `.cursor/` exists     |
| [`agents/`](agents)       | subagent definitions, neutral frontmatter, no model ids       | generated into `.claude/agents/` and `.opencode/agents/`                 |
| [`hooks/`](hooks)         | the guard, hint and context hooks                             | symlinked into `.claude/hooks/`                                          |
| [`skills/`](skills)       | invocable skills (`<name>/SKILL.md`)                          | symlinked into `.claude/skills/`; OpenCode reads `.agents/skills` itself |
| [`reference/`](reference) | fenced upstream material (the Encore skills, ADR 0258)        | not projected; read on purpose by `compiler-engineer`                    |
| [`specs/`](specs)         | specs, one `sta-<n>-<slug>/` folder per Linear issue          | read in place; held to their stage by `stackra spec gate ci`             |
| [`templates/`](templates) | the spec, plan and tasks templates                            | symlinked into `.claude/templates/` and `.opencode/templates/`           |
| `agents.yaml`             | the tracker key scheme, the specs folder and the rule set     | read by `stackra spec gate` and `stackra spec trace`                     |
| `quality-words.yaml`      | the vague words a spec's FR, NFR and AC lines may not use     | read by `stackra spec gate` (FR-29)                                      |
| `constitution.md`         | the constitution, rendered from the docs laws                 | written by `stackra constitution`; read by the `flow-*` skills           |
| `models.yaml`             | which model each assistant runs for each agent tier           | read by `stackra agents sync`                                            |
| `routing.yaml`            | task type → executor, model and agent; the daily OpenCode cap | read by `pnpm delegate` and `pnpm ai:spend`                              |

A folder's `README.md` is documentation and is never projected.

## Generated, not hand-edited

Generated files open with a provenance marker. `stackra agents check` (and `stackra spec gate ci`, part of
`pnpm validate`) fails on drift or on a hand-edited projection rather than silently overwriting it; `pnpm agents:sync`
repairs it. The sync also writes `CLAUDE.md` (it imports `AGENTS.md`), renders `.mcp.yaml` into the gitignored local
`.mcp.json` (on install outside CI; the check compares it only if present) and, where the folders exist, Cursor's
`.cursor/rules/*.mdc` from `rules/` and Codex's `.codex/config.toml` from `.mcp.yaml`.
`stackra validate --repository` lints the agent sources.

```bash
pnpm agents:sync     # stackra agents sync: write every tool's files from .agents/
pnpm agents:check    # stackra agents check: fails on drift
```

The `guard-paths` hook refuses writes to `.claude/agents/`, `.opencode/agents/`, `.mcp.json` and the generated
block of `AGENTS.md`.

## Writing for this folder

Keep every rule and agent short and **true**. A wrong always-on rule is loaded into every session and misleads at a
cost; verify each claim against a real file, and name the check that enforces it (or say "planned"). See
[rules that don't rot](../apps/docs/src/docs/agents/rules-that-dont-rot.mdx).
