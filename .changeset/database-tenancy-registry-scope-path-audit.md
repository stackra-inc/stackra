---
"@stackra/database": patch
---

`assertRowSecurity` (`@stackra/database/testing`) now holds tenancy's `tenancy.tenants` and `tenancy.placed_tenants` to their declared rule instead of skipping them as platform tables (STA-3882, ADR 0541 amendment of 2026-12-09). Both tables hold the tenants themselves, so they keep `scope_path` under the ancestor policy, not `tenant_id`. They are now listed in `SCOPE_PATH_TABLES`, not `PLATFORM_TABLES`. For each, the audit checks that row-level security is enabled and forced, and that the table has exactly one policy: the generated ancestor policy on `app.scope_paths`. It then probes the table as the service role. A session with no granted path must see no row. A session granted one path must see only that path's row, and must not be able to move it.

Any other ancestor `scope_path` table without `tenant_id` is still a gap. A service's generated `tenant-isolation.int.test.ts` passes when it hosts `@stackra/tenancy`, with no change on your side.
