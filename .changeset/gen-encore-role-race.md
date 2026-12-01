---
"@stackra/gen": patch
---

The Encore copy of a migration lets a create-if-missing role block pass on `unique_violation` too: Encore migrates an
app's databases at once, and two of them creating `stackra_system_access` together failed one with SQLSTATE 23505.
`.stackra/migrations` and the migration lock do not change.
