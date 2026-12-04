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

| Command                         | What it does                                               |
| ------------------------------- | ---------------------------------------------------------- |
| `stackra agents sync` / `check` | write every tool's files from `.agents/`, or fail on drift |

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

## Example

```ts
import { syncAgents } from "@stackra/agents/node";

const drift = syncAgents(process.cwd(), { check: true }).drift;
```
