---
"@stackra/repo-checks": minor
---

Standard change (ADR 0294, amendment of 2026-11-30): an app's `src/` gains two groups, `functions/` for `.function.ts`
files (plain functions) and `constants/` for `.constant.ts` files (fixed values). They mirror the module groups of the
same names. `APP_GROUPS` lists both, so `groupsFor("function")` and `groupsFor("constant")` now name them as app homes
as well as module homes, and the generated structure page (`stackra structure`) shows the two rows. `helpers/` and `utils/` stay banned. Apps that kept pure
helpers in `lib/` or `utils/` can move them into `functions/` and `constants/`.
