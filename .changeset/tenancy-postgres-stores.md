---
"@stackra/tenancy": minor
---

Postgres drivers for `TenantDirectory`, `TenantMembers`, `TenantProfile`, `TenantTokens`, `TenantPlacement` and
`TenantShares` (ADR 0541, accepted). `TenantDirectory` keeps tenants in `tenancy.tenants` and adds each tenant's scope
node. `TenantMembers` keeps members and invitations in `tenancy.memberships` and `tenancy.invitations`, on the server.
`TenantProfile` keeps each tenant's profile in `tenancy.profiles`. `TenantTokens` keeps token hashes in
`tenancy.issued_tokens`; an anonymous call resolves one through the system function `tenancy.find_tenant_token`.
`TenantPlacement` keeps each tenant's region and cell in `tenancy.placed_tenants` (`PlacedTenantService.place` at
sign-up). `TenantShares` keeps one copy of each share per party in `tenancy.share_parties`, and a party makes only its own moves
in the other's copy: only the receiver accepts or declines, and a party revokes in its own name only.

The new `TenantStoresConfig` (`tenancy.tenant_stores`) picks each driver, and boot fails when a deployed environment
(`preview`, `staging`, `production`) keeps any of the six stores in memory. `TenantMembersConfig`
(`tenancy.tenant_members`) holds the owner role, the outside-member roles and the invitation lifetime. A `TenantDraft`
may name its `parent` node.

Upgrade: run the six new migrations, grant the app's database role `EXECUTE` on `tenancy.find_tenant_token`, place
every existing tenant (`PlacedTenantService.place`) and establish its profile (`ProfileService.establish`), then set
`config.tenancy.tenant_stores.directory`, `.members`, `.profile`, `.tokens`, `.placement` and `.shares` to `postgres`
in runway for every deployed environment.
