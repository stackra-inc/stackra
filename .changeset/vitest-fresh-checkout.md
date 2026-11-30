---
"@stackra/vitest-config": minor
"@stackra/gen": patch
---

A member's `vitest.config.ts` now loads before `stackra gen` has run. The new `@stackra/vitest-config/generated` entry
exports `loadGeneratedConfig(url)`: it returns gen's `.stackra/vitest.config.ts` when it exists, and otherwise the
decorators preset rooted at the member with the unit tier and no generated setup, with one warning that names
`pnpm gen`. Every authored member config in this repository uses it instead of a static
`import generated from "./.stackra/vitest.config"`, which failed on a fresh clone and in the VS Code Vitest extension.

`stackra gen` keeps an authored root `vitest.config.ts` written this way, and its `shim_authored` refusal for Vitest
now names `loadGeneratedConfig` in its fix.
