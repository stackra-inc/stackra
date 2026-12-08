---
"@stackra/gen": patch
---

Gen no longer binds `TenancyCheck` (tenancy's region guard) over a `TenantPlacement` driver table that a config picks
(`selectedBy`). `@stackra/tenancy` now ships a `postgres` placement store beside `memory`, picked by
`tenancy.tenant_stores.placement` with `memory` as the default and the dev and test store (ADR 0541). The guard fails
closed on a tenant with no placement, so binding it for that table would refuse every tenant call in `stackra dev`, in
tests and in every app that has not placed its tenants yet. A service still gets the guard over its own placement
driver or a hosted package's non-memory table that no config picks, as before.
