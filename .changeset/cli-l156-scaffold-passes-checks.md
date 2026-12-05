---
"@stackra/cli": patch
---

`stackra new package <name> --entries … | --data` scaffolds a package that core's own checks pass with no edits: no
config class or root module stubs (oxlint and gen refused them, and the CLI's own package template writes neither),
no authored `vitest.config.ts` (gen refused it; gen writes the shim), a `tsdown.config.ts` in the merge form gen keeps,
`definePackage({})` in `stackra.config.ts`, and `exports` with only `./assets/*`. The next steps name
`stackra architecture-map` when the repository keeps the map (lesson L156).
