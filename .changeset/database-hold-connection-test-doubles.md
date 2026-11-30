---
"@stackra/database": patch
---

`holdConnection` (the connection gate in front of `runTransaction` and `CrudService`'s own-transaction writes) treats
an entity manager without `getDriver`, such as a hand-made test double of `em`, as a database with no gate and runs its
work at once, instead of failing with `em.getDriver is not a function`. A real MikroORM entity manager is unaffected.
