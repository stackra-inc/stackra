---
"@stackra/tenancy": minor
"@stackra/gen": minor
---

A suspended or closed tenant is now refused in the tenancy step, the first step of every call (STA-3545). The new
`TenantStanding` port answers where a tenant stands (`active`, `suspended`, `closed`); `MemoryTenantStandingDriver`
knows every tenant it was not told about as active. What each standing blocks is configuration, `TenantStandingConfig`
(`tenancy.tenant_standing`): by default a suspended tenant's actions are refused `tenant_suspended` while its reads and
exports still run, every call of a closed tenant is refused `tenant_closed`, and the platform area is left alone so an
operator can still act. `RegionGuardDriver` checks the standing before the region and now takes the standing port and
its config as constructor arguments. The new `TenantStandingCheckDriver` is the standing check alone. Gen binds the
`TenancyCheck` where tenancy isolates a service's calls and a real source is bound: the region guard over a placement
map other than the memory one, else the standing check over a `TenantStanding` driver other than the memory one. A
service with only the memory drivers binds no tenancy step, as before.
