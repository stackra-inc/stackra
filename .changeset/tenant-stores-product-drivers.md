---
"@stackra/tenancy": minor
"@stackra/container": minor
"@stackra/gen": minor
---

A tenant store accepts a product's own durable driver (ADR 0541, amendment of 2026-12-09; STA-4009). Each field of `tenancy.tenant_stores` (`directory`, `members`, `profile`, `tokens`, `placement`, `shares`) is now a non-empty driver name instead of `memory` or `postgres` only, so a product can select its own driver of the port (Figentra OS's `records_scope_tokens` for `TenantTokens`). The container checks the name against the merged driver table and fails boot with `UnresolvedPortError` for a name no driver has; a deployed environment still refuses `memory`. `@stackra/container` adds `MemberDriverRegistry`, which `DriverName<Port>` unions with `DriverRegistry`, and gen writes a member's own drivers of another package's port there when that package's authored stand-in already declares the key, so the product's name type-checks without TS2717 and a misspelling is still a type error.
