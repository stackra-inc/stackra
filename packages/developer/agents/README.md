# @stackra/agents

<!--
Stackra file contract:
Purpose: the package's reader guide: the projection of `.agents/` into every AI tool's files.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0282 (decisions 9 and 10); ADR 0016; the owner's ruling of 2026-12-04 that Figentra Flow and
                    the spec gate are retired.
-->

Stackra's own agent setup. One source, `.agents/`, holds the agents, rules, skills, hooks and model routing; this
package writes each AI tool's files from that source.

**Tier:** `tier:lib` (`packages/developer/agents`). Entries `.` (the pure projection, isomorphic) and `./node`
(`syncAgents`: files).

The spec gate and spec trace (ADR 0502) are retired with Figentra Flow (owner's ruling of 2026-12-04): the rule "no
code without an answered questionnaire and a plan" stays as a written rule, with no hook and no gate. `stackra spec
gate` and `stackra spec trace` print a retirement notice in 0.34.0 and are removed after it.

## Commands

The `stackra` CLI runs it:

| Command                                | What it does                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| `stackra agents setup --target <tool>` | set the project up for `claude-code`, `opencode`, `cursor` or `codex`, then sync     |
| `stackra agents sync` / `check`        | write every tool's files from `.agents/`, or fail on drift                          |

## Setting a tool up

`setupAgents(root, targets)` (`stackra agents setup --target <tool>`, STA-3624) never asks anything. For each tool in
`AGENT_SETUP_TARGETS` it makes the tool's folder, which is what tells sync to write for that tool, and writes the
files the tool needs that sync does not render, each only when it is missing:

- OpenCode: `opencode.json` (`opencodeConfig`: the schema, `AGENTS.md` as the instructions, the `.mcp.yaml` servers as
  `local` or `remote` entries) unless an `opencode.json` or `opencode.jsonc` is there, and the guard plugin
  (`assets/opencode/guard-plugin.mjs`, a copy of the template's) at `.opencode/plugins/guard/index.mjs` unless a
  plugin there already runs `.agents/hooks/guard.mjs`.
- Cursor: `.cursor/mcp.json` (`cursorMcpConfig`: the `.mcp.yaml` servers in the `.mcp.json` shape), when there is a
  `.mcp.yaml`.
- Claude Code and Codex: only the folder.

Then it runs `syncAgents` once. A second run changes nothing. A link where a folder belongs is a conflict and nothing
is written through it; an invalid `.mcp.yaml` is broken and no MCP file is made from it. Placeholders such as
`$TOKEN` are copied as they are, so no secret value is written (ADR 0173).

## Configuration: `.agents/agents.yaml`

```yaml
template: stackra # the layout template `stackra validate --repository` holds the root to (ADR 0528)
```

The layout check reads `template`; a repository without the file is held to the stackra template. The `tracker` and
`specs` keys belonged to the spec gate and are read by nothing since 0.34.0.

## What sync writes

From `.agents/agents/<id>.md`, the agent in Claude Code's dialect (`.claude/agents/`) and OpenCode's
(`.opencode/agents/`), the model from its `tier` and `.agents/models.yaml`; links to `.agents/skills`, `hooks` and
`templates`; `.agents/hooks/_reviewer-agents.mjs`; `CLAUDE.md` (it imports `AGENTS.md`); the gitignored `.mcp.json`
from `.mcp.yaml`; and, where the folders exist, `.cursor/rules/<rule>.mdc` from `.agents/rules/` and
`.codex/config.toml` from `.mcp.yaml`. Each generated file names its source; a hand-written file in its place is a
conflict and is never overwritten.

## The agent guard and the settings floor

Where an assistant is set up (`.claude/`, or OpenCode's `.opencode/`, `opencode.json` or `opencode.jsonc`), sync also
delivers the agent guard, the PreToolUse hook that
refuses an agent's dangerous commands and writes to the hook and settings files. Its one source is this package's
`assets/hooks/guard.mjs`, with its node:test suite beside it in `assets/hooks/__tests__/`.

- Sync copies it byte for byte to `.agents/hooks/guard.mjs`, the path the hook runs. It is a copy, not a path into
  `node_modules`: the hook must run before any install (a fresh clone has no `node_modules`, and a hook whose file is
  missing blocks every call), and the guard refuses an agent's write under `.agents/hooks/` but not under
  `node_modules`.
- The copy is replaced only when it is a guard an earlier release shipped. Any other file there is a conflict, never
  overwritten. `check` fails while the copy is missing, older or changed.
- For Claude Code, sync holds `.claude/settings.json` to `assets/claude/required-settings.yaml`: it adds the guard's
  hook group and any missing `deny` or `ask` rule. It never removes or reorders a rule and never adds an `allow` rule;
  `check` names what is missing. A settings file that is not a JSON object is broken and left alone.
- The guard's hook group counts as present only when one PreToolUse group covers all six tools (Bash, PowerShell,
  Edit, Write, MultiEdit, NotebookEdit) and holds both hook forms, each with `onFailure: block`: the exec form (`node`
  with the guard's path in `args`) and the shell form (a line naming the guard and ending `|| exit 2`). Anything less
  is missing: `check` fails, and sync adds the full group after the app's own, which it keeps as it is.
- `disableAllHooks: true` in `.claude/settings.json` or `.claude/settings.local.json` turns the guard off with every
  other hook, so `check` fails on it. Sync never removes the key and never writes `settings.local.json`; remove the
  key by hand.
- A settings file whose `permissions`, `permissions.deny`, `permissions.ask`, `hooks` or `hooks.PreToolUse` has the
  wrong shape is broken and left alone, so a value you wrote is never replaced by the floor's.
- Where OpenCode is set up, `check` fails until a plugin under `.opencode/plugins/` (or `.opencode/plugin/`) runs
  `.agents/hooks/guard.mjs`. The kit does not write that plugin; the template's `.opencode/plugins/guard/` does it.
- Sync never writes through a symbolic link. A link at `.claude/`, `.claude/settings.json`, `.opencode/`, `.agents/`,
  `.agents/hooks/` or the guard's path is a conflict, and so is anything but a file at the guard's path.
- There is no opt-out: a floor rule you remove comes back on the next sync (the owner's choice, review M4).

## Example

```ts
import { syncAgents } from "@stackra/agents/node";

const drift = syncAgents(process.cwd(), { check: true }).drift;
```
