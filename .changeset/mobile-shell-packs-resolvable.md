---
"@stackra/stackra-mobile": patch
---

The published mobile shell line now resolves its own files. Its shipped `src` used `#src/*` imports, and the packed
package.json carries no `imports` map, so the `./shell` types (and the app entry) could not resolve outside the repo.
The shipped files now import each other by relative path, `exports["."]` names `src/main.ts` to match `main`, and the
entry's stylesheet import has a type declaration. Nothing changes inside the repo.
