# Implementation Plan: @stackra/agents, one source in `.agents/` written to every AI tool, replacing Figentra Flow

**Spec**: `.agents/specs/sta-2941-agents-package/spec.md` · **Linear**: STA-2941 · **Date**: 2026-11-30

## Summary

A new package, `@stackra/agents`, ports Figentra Flow 0.11.0's spec gate, trace and assistant projection as Stackra
code: pure rules in `.` and the repository runners in `./node`. The CLI's `spec gate`, `spec trace`, `agents sync` and
`agents check` call it. The repository drops `.flow/`'s tracked files and `packages/developer/flow-preset`; their
sources live in `.agents/`. `@figentra-oss/flow` stays pinned at 0.11.0 for the workflow commands alone, with a
minimal `flow.config.json` (ADR 0536 decision 4), until STA-2790 ports them.

## Technical Context

TypeScript on Node 24; `yaml` and `zod` from the catalog; vitest. No network, no tracker call.

## Constitution Check

| Law                                   | Result | Note                                                              |
| ------------------------------------- | ------ | ----------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | the CLI imports `@stackra/agents`; the package imports no app     |
| Secrets (ADR 0009)                    | PASS   | none read or written; Codex's config keeps `$VAR` placeholders    |
| Security                              | PASS   | sync never overwrites a hand-written file; `check` writes nothing |
| HTTP and events                       | N/A    | none                                                              |
| Tenancy                               | N/A    | developer tooling                                                 |
| Delegation                            | PASS   | Claude only                                                       |
| Not built yet (ADR 0011)              | N/A    | none                                                              |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/` beside their subjects                       |
| Versions and catalogs                 | PASS   | catalog versions; changesets for agents, cli and repo-checks      |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                 |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                         |
| Docs and ADRs                         | PASS   | the agents docs pages; ADR 0536; 0503 and 0510 marked amended     |

## Deploy modes

| Mode       | Behaviour                                      |
| ---------- | ---------------------------------------------- |
| SaaS       | developer tooling; nothing deploys             |
| On-prem    | the same                                       |
| Air-gapped | the same; the commands read files and git only |

## Architecture overview

`.agents/` is the source. `syncAgents(root)` reads it and writes each tool's files; with `check` it reports drift.
`runSpecGate(args, io)` and `runSpecTrace(args, io)` read `.agents/agents.yaml` (key scheme, specs folder, rule set),
`.agents/routing.yaml`, `.agents/templates/` and `.agents/quality-words.yaml`, run git read-only, and apply the pure
rules of `@stackra/agents`. The CLI commands are thin.

## Components and responsibilities

Two components: the pure rules, and the runners with the thin CLI commands over them.

### rules

```text
packages/developer/agents/
└── src/
    └── core/
        └── functions/
            ├── check-stage.function.ts
            └── render-agent.function.ts
```

```ts
export function checkStage(folder: string, text: string, context: StageContext): string[];
export function renderAgent(
  assistant: "claude" | "opencode",
  agent: AgentSource,
  body: string,
  models: ModelMap | undefined,
  sourceRel: string,
): string;
```

### runners

```text
packages/developer/
├── agents/
│   └── src/
│       └── node/
│           └── functions/
│               ├── run-spec-gate.function.ts
│               ├── run-spec-trace.function.ts
│               └── sync-agents.function.ts
└── cli/
    └── src/
        └── node/
            └── commands/
                ├── spec-gate.command.ts
                ├── spec-trace.command.ts
                ├── agents-sync.command.ts
                └── agents-check.command.ts
```

```ts
export function runSpecGate(args: readonly string[], io: GateIo): number;
export function runSpecTrace(args: readonly string[], io: GateIo): number;
export function syncAgents(root: string, options: { readonly check?: boolean } = {}): Projection;
```

## Files and folders

```text
.agents/
.claude/
.opencode/
.github/
.flow/
apps/docs/
packages/developer/
tools/scripts/
.changeset/
.gitignore
.mcp.yaml
.oxfmtrc.jsonc
.oxlintrc.jsonc
.pnpmfile.mjs
AGENTS.md
CLAUDE.md
README.md
STATE.md
flow.config.json
knip.jsonc
lefthook.yml
opencode.jsonc
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
```

## Data models and migrations

None.

## Contracts

`@stackra/agents` exports the rules (`.`) and the runners (`./node`). `.agents/agents.yaml` takes `template`,
`tracker` (`kind`, `team` or `project`, `branchPrefix`, `otherBranchPrefixes`) and `specs` (`dir`, `bugsDir`, `rules`);
an unknown key is refused. The CLI adds `spec:gate` and `spec:trace`; `agents:sync` and `agents:check` keep their names.

## Error handling

An invalid `.agents/agents.yaml` or `.agents/quality-words.yaml` throws `AgentsConfigError` naming the file. A broken
agent, rule or models file and a hand-written file where a generated one belongs are reported, never skipped or
overwritten. A missing base ref is reported and the diff checks skip, as Flow did.

## Security and tenancy

No secret is read or written; git runs read-only. No tenant data.

## Testing strategy

Unit tests for every rule family and the projection, and runner tests over a temporary git repository (74 tests,
93% of lines). A parity run compared `fflow gate ci` and `fflow trace ci` 0.11.0 with the new commands on the last
34 merged pull requests that touched specs or code: the same problems in 68 of 68 runs. The projection of this
repository differs from Flow's only in the marker line.

## Rollout

One pull request. The template repository follows in its own. Figentra Flow's workflow commands stay, pinned, until
STA-2790 ports them; `no-flow-install.test.mjs` keeps every agent source on the commands that exist.
