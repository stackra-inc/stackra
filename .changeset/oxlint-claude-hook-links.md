---
"@stackra/oxlint-config": patch
---

The base preset treats `.claude/hooks/*.mjs`, the links `stackra agents sync` makes to the `.agents/hooks/` scripts,
like their source: `stackra/one-declaration-per-file` and `no-console` are off there too. A `stackra create` app's
first commit stages `.claude/hooks/guard.mjs`, and its pre-commit oxlint refused it, so the commit failed (STA-2829).
