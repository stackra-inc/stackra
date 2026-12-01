---
"@stackra/gen": minor
---

A service that owns tenant rows (an own or hosted `BelongsToTenant` / `BelongsToTenantOrPlatform` model) or declares
`@stackra/tenancy` now gets `CallIsolation` in its generated wiring (tenancy's `CallIsolationDriver`), so every
pipeline call runs in the caller's isolation transaction with `app.tenant_id` set instead of being refused by the
forced row-level policy. A service with an action that declares `@stackra/database` gets `UnitOfWork`
(`DatabaseUnitOfWorkDriver`), so an action's writes commit. `TenancyCheck` (the fail-closed region guard) is bound
only where a placement map other than the empty `memory` one is declared. The new staged check
`call_isolation_missing` warns (and refuses under `STACKRA_GEN_STRICT=1`) when a service owns tenant rows but no
declared package ships a `CallIsolation` driver.
