---
"@stackra/cli": patch
---

A package fresh from `stackra new package <name> --entries … | --data` now stops `build` with one line ("nothing to
build yet: add your first file in src/, then its package.json export and its entry in tsdown.config.ts") instead of
tsdown's "No input files", and its READMEs say how an entry is added now that gen writes the barrels into
`.stackra/entry/`. A new integration test (`test:int`) runs gen, tsc and that build on a freshly scaffolded package
(lesson L156).
