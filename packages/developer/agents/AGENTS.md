# AGENTS — @stackra/agents

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/agents: where the spec rules, the runners and the projection go.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0502; ADR 0282 (decisions 9 and 10); ADR 0016.
-->

The spec gate, the spec trace and the agent-file projection of the repository (ADR 0502, ADR 0282). Member at
`packages/developer/agents` (`tier:lib`). Entries `.` (pure) and `./node` (files and git).

## Where things go

| You are writing…                            | It goes in…                                   |
| ------------------------------------------- | --------------------------------------------- |
| A spec rule (pure, text in, problems out)   | `src/core/functions/<name>.function.ts`       |
| A rule's constant (sections, floors, words) | `src/core/constants/<name>.constant.ts`       |
| A projection (one tool's dialect)           | `src/core/functions/<name>.function.ts`       |
| Anything that reads files or runs git       | `src/node/functions/<name>.function.ts`       |
| A test                                      | `__tests__/<name>.<kind>.test.ts` beside it   |

## Rules

- The rules keep ADR 0502's behaviour: a change to what passes or fails a spec needs its own spec and a note in the
  ADR. Problem texts are part of the contract (CI and agents read them); keep them stable.
- `.` stays pure: no `node:*` import outside `src/node/`. Git runs read-only.
- Sync never overwrites a file it did not generate and never writes a user-level file; `check` writes nothing.
- No secret value: Codex's config copies `.mcp.yaml`'s `$VAR` placeholders as they are.

## PII

None. Specs, agents and rules are repository documents; the package stores nothing.
