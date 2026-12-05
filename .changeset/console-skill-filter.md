---
"@stackra/skills": patch
---

The `frontend-resource-console` skill's check runs the tests of the package with the `./console` export: an app holds
no console member any more (A50, ADR 0515), so it no longer names `@figentra/console`.
