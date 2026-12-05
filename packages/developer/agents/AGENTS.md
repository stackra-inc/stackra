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
- `assets/hooks/guard.mjs` is the agent guard's one source. Its rules change only by the owner's decision, with its
  tests in the same change; then update `GUARD_SHA256` and append the new hash to `SHIPPED_GUARD_SHA256` (never drop
  one, or sync reports an older app copy as a conflict).
- The settings floor (`assets/claude/required-settings.yaml`) and `mergeClaudeSettings` only add: never an `allow`
  rule, never a removed or reordered `deny` or `ask` rule. The tests in `merge-claude-settings.function.test.ts` hold
  this; do not weaken them.

## PII

None. Agents and rules are repository documents; the package stores nothing.
