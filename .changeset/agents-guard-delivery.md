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
- The guard's hook group counts as present only when one PreToolUse group covers all six tools and holds both hook
  forms, the exec form (`node` with the guard's path in `args`) and the shell form (ending `|| exit 2`), each with
  `onFailure: block`. One form only, a hook that does not block, or the forms split across groups is missing:
  `stackra agents check` fails, and `stackra agents sync` adds the full group beside the app's own, which it keeps.
- New exports from `@stackra/agents`: `mergeClaudeSettings`, `GUARD_SHA256`, `GUARD_TARGET`, `SHIPPED_GUARD_SHA256`
  and the `ClaudeHook`, `ClaudeHookGroup`, `ClaudeSettings`, `ClaudeSettingsFloor` and `ClaudeSettingsMerge` types.
