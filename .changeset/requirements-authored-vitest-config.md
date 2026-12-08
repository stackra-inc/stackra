---
---

No release: `@stackra/requirements` gains an authored, tracked `vitest.config.ts` (test configuration only, not in the
published files), so knip and `vitest.int.config.ts` find it even when a turbo cache hit leaves gen's gitignored root
shim off disk (STA-3764).
