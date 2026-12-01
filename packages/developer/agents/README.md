# @stackra/agents

<!--
Stackra file contract:
Purpose: the package's reader guide: the spec gate and trace of ADR 0502 and the projection of `.agents/` into every
         AI tool's files.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0502; ADR 0282 (decisions 9 and 10); ADR 0016.
-->

Stackra's own agent workflow. One source, `.agents/`, holds the agents, rules, skills, hooks, spec templates, specs,
model routing and the repository's spec configuration; this package checks the specs against ADR 0502 and writes each
AI tool's files from that source. It replaces Figentra Flow's gate, trace and sync with the same rules (ported from
`@figentra-oss/flow` 0.11.0).

**Tier:** `tier:lib` (`packages/developer/agents`). Entries `.` (pure rules, isomorphic) and `./node` (the runners:
files and git). Depends on yaml and zod.

## Commands

The `stackra` CLI runs it:

| Command                                                | What it does                                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `stackra spec gate ci [--base origin/main]`            | agent files in sync, the stage gate of every changed spec, lane, tier and scope  |
| `stackra spec gate check <dir>` / `tasks <tasks.md>`   | one spec folder, or the tasks lint                                               |
| `stackra spec gate plan <spec.md>`                     | the questionnaire that lets a plan start (the plan-gate hook calls it)           |
| `stackra spec gate lane` / `branch` / `dir`            | the lane and tier floor, the branch name, the branch's spec folder               |
| `stackra spec trace ci` / `trace <dir>` / `drift <dir>` | Impact drift, contract drift and `@covers` traceability                          |
| `stackra agents sync` / `check`                        | write every tool's files from `.agents/`, or fail on drift                       |

## Configuration: `.agents/agents.yaml`

```yaml
template: stackra # the layout template (ADR 0528)
tracker: # the keys of branches, spec folders and Refs: trailers
  kind: linear # linear | github-issues | jira
  team: STA
  branchPrefix: figentra
  otherBranchPrefixes: [delegate]
specs:
  dir: .agents/specs
  rules: stackra # stackra | neutral
```

Beside it the gate reads `.agents/routing.yaml` (task types), `.agents/templates/{spec,plan}-template.md` (their
placeholders) and `.agents/quality-words.yaml` (the vague words). Without `agents.yaml`, any `<letters>-<n>` is a key
and the neutral rules apply.

## What sync writes

From `.agents/agents/<id>.md`, the agent in Claude Code's dialect (`.claude/agents/`) and OpenCode's
(`.opencode/agents/`), the model from its `tier` and `.agents/models.yaml`; links to `.agents/skills`, `hooks` and
`templates`; `.agents/hooks/_reviewer-agents.mjs`; `CLAUDE.md` (it imports `AGENTS.md`); the gitignored `.mcp.json`
from `.mcp.yaml`; and, where the folders exist, `.cursor/rules/<rule>.mdc` from `.agents/rules/` and
`.codex/config.toml` from `.mcp.yaml`. Each generated file names its source; a hand-written file in its place is a
conflict and is never overwritten.

## Example

```ts
import { runSpecGate, syncAgents } from "@stackra/agents/node";

const drift = syncAgents(process.cwd(), { check: true }).drift;
const code = runSpecGate(["ci", "--base=origin/main"], {
  root: process.cwd(),
  env: process.env,
  out: console.log,
  err: console.error,
});
```
