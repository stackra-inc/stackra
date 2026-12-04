---
"@stackra/agents": minor
---

The agent guard has one source: `@stackra/agents` ships it as `assets/hooks/guard.mjs`, with its node:test suite in
`assets/hooks/__tests__/`. Its rules are the template's guard, byte for byte.

- Where `.claude/` or `.opencode/` exists, `stackra agents sync` copies the guard to `.agents/hooks/guard.mjs`, the
  path the hook runs. A copy is replaced only when it is a guard an earlier release shipped (`SHIPPED_GUARD_SHA256`);
  any other file there is a conflict and is never overwritten. `stackra agents check` fails while the copy is missing,
  older or changed.
- For Claude Code, sync holds `.claude/settings.json` to `assets/claude/required-settings.yaml`: it adds the guard's
  PreToolUse hook group and any missing `deny` or `ask` rule. It never removes or reorders a rule and never adds an
  `allow` rule. `check` names what is missing.
- New exports from `@stackra/agents`: `mergeClaudeSettings`, `GUARD_SHA256`, `GUARD_TARGET`, `SHIPPED_GUARD_SHA256`
  and the `ClaudeHook`, `ClaudeHookGroup`, `ClaudeSettings`, `ClaudeSettingsFloor` and `ClaudeSettingsMerge` types.
