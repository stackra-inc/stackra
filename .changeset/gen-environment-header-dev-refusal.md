---
"@stackra/gen": patch
---

The generated `stackra-encore/<member>/environment.ts` header now also names the refusal of `dev` or `test` declared on
a platform that is no developer machine, which `@stackra/config` adds in this release. Comment only; the code it
writes is unchanged.
