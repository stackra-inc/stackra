# AGENTS — @stackra/agents

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/agents: where the projection and its runner go.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0282 (decisions 9 and 10); ADR 0016; the owner's ruling of 2026-12-04 that Figentra Flow and
                    the spec gate are retired.
-->

The agent-file projection of the repository (ADR 0282). Member at `packages/developer/agents` (`tier:lib`). Entries
`.` (pure) and `./node` (files). The spec gate and trace that lived here are retired (2026-12-04); do not bring a spec
rule, tier, lane or plan gate back here.

## Where things go

| You are writing…                  | It goes in…                                 |
| --------------------------------- | ------------------------------------------- |
| A projection (one tool's dialect) | `src/core/functions/<name>.function.ts`     |
| A projection's constant           | `src/core/constants/<name>.constant.ts`     |
| Anything that reads files         | `src/node/functions/<name>.function.ts`     |
| A test                            | `__tests__/<name>.<kind>.test.ts` beside it |

## Rules

- `.` stays pure: no `node:*` import outside `src/node/`.
- Sync never overwrites a file it did not generate and never writes a user-level file; `check` writes nothing.
- No secret value: Codex's config copies `.mcp.yaml`'s `$VAR` placeholders as they are.

## PII

None. Agents and rules are repository documents; the package stores nothing.
