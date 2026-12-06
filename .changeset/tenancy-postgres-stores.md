---
"@stackra/tenancy": minor
---

Postgres drivers for `TenantDirectory` and `TenantMembers` (ADR 0538). `TenantDirectory` keeps tenants in
`tenancy.tenants` and adds each tenant's scope node. `TenantMembers` keeps members and invitations in
`tenancy.memberships` and `tenancy.invitations`, on the server. The new `TenantStoresConfig`
(`tenancy.tenant_stores`) picks each driver, and boot fails when a deployed environment (`preview`, `staging`,
`production`) keeps either store in memory. `TenantMembersConfig` (`tenancy.tenant_members`) holds the owner role,
the outside-member roles and the invitation lifetime. A `TenantDraft` may name its `parent` node.

Upgrade: run the two new migrations, then set `config.tenancy.tenant_stores.directory` and `.members` to `postgres`
in runway for every deployed environment.
