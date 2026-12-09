---
"@stackra/database": patch
---

`assertRowSecurity` (`@stackra/database/testing`) now lists tenancy's `tenancy.tenants` and `tenancy.placed_tenants` in `PLATFORM_TABLES`. Both keep one row per tenant scope node under row-level security on `scope_path` (ADR 0541 decision 2), like `scope.scope_nodes`, so a service's generated tenant-isolation test no longer reports them as `tenant_id` gaps once its migrations include tenancy's postgres stores (STA-2796).
