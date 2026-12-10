---
"@stackra/stackra-mobile": patch
---

The published mobile shell line now resolves its own files. It ships its `src`, which imports `#src/*`, but the pack
hook dropped the `imports` map from every tarball, so the `./shell` types and the app entry could not resolve outside
the repo. A member that ships its source now keeps the map, with each fallback array expanded into exact entries (one
per shipped file). `exports["."]` names `src/main.ts` to match `main`, and the entry's stylesheet import has a type
declaration. Nothing changes inside the repo or for members built to `dist`.
