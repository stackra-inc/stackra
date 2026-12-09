---
"@stackra/tenancy": minor
"@stackra/gen": minor
---

Subtree isolation inside a tenant (STA-3980, ADR 0239 amendment of 2026-12-09). New `BelongsToScope` trait and `t.belongsToScope()` macro: `scope_path ltree not null` with a GiST index, defaulting to the call's scope path, and the restrictive policy `pol_<table>_scope_path` over `app.scope_paths`, so a call acting at a branch reads and writes only that branch and below, in the database. `{ expand: true }` and `{ contract: true, safeNotNull: true }` make an existing table scope-owned. New `TenantWide` marker for a tenant-owned model whose rows belong to the whole tenant. New `assertSubtreeIsolation` in `@stackra/tenancy/testing`, and gen's generated isolation test now probes every `BelongsToScope` table (own or hosted) with it.
