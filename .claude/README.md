# `.claude/`

What Claude Code reads in this repository. Most of it is projected from [`.agents/`](../.agents) by
`pnpm agents:sync`; edit the source there, never the projection. Claude reads the repository rules through
`CLAUDE.md` → `@AGENTS.md`, so there is no `.claude/rules/`.

| Path            | Holds                                                                                        | Edit here?                                                |
| --------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `settings.json` | permissions (allow, ask, deny), enabled plugins and the hook wiring to `.agents/hooks/*.mjs` | yes                                                       |
| `launch.json`   | the dev servers Claude's preview tools start, generated from the runways by `stackra gen`    | no: change the runway, then `pnpm gen:workspace`          |
| `commands/`     | slash commands: `/sync` (agents sync and check) and `/verify` (the repo gate)                | yes                                                       |
| `agents/`       | subagents generated from `.agents/agents/*.md` with Claude's frontmatter and model tier      | no: `guard-paths` refuses it; edit `.agents/agents`       |
| `hooks/`        | symlinks to `.agents/hooks/*` (the guard there is written by `pnpm agents:sync`)             | no: edit `.agents/hooks`                                  |
| `skills/<name>` | symlinks to `.agents/skills/<name>`                                                          | no: edit `.agents/skills`                                 |
| `worktrees/`    | agent worktrees, local and gitignored                                                        | —                                                         |

## Rules

- `settings.json` and `launch.json` stay strict `.json`: Claude Code reads fixed names (`MUST_STAY_JSON` in
  `@stackra/repo-checks`).
- `stackra agents check` (in `pnpm validate` and CI) fails on drift between `.agents/` and this folder, when
  `settings.json` lacks a deny or ask rule or the guard's hook group the agent kit requires, and when
  `disableAllHooks` is true here or in `settings.local.json`.
- No secret goes in `settings.json`; MCP servers that need a token start through `tools/scripts/mcp.sh`, which reads
  the Infisical vault ([secrets rule](../.agents/rules/secrets.md)).

Docs: [agents](../apps/docs/src/docs/agents/index.mdx),
[ADR 0016](../apps/docs/src/docs/adr/0016-agents-source-of-truth.mdx).
