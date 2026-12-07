---
"@stackra/cli": patch
---

`stackra consumer-gate` keeps the scaffold service's dependency map sorted when it adds the matrix
`dependencies` (STA-3462). It appended them after the map `stackra new service` writes, so `@stackra/actions`,
`@stackra/iam`, `@stackra/queue` and `@stackra/scheduler` followed `zod` and the gate's own `format` step failed on
`services/gate-example/package.json`. The names are now merged in code-point order, as `pnpm add` writes them and as
the app's `oxfmt --check .` expects.
