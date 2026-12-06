---
"@stackra/iam": minor
---

A store for `RoleGrants` (ADR 0541). `PostgresRoleGrantsDriver` (`./node`) keeps each role a principal holds at a scope
node in `iam.role_grants`, in the running call's tenant. Row security hides every other tenant's grants, and a session
granted at a branch sees only the grants at or below it. A platform call keeps operator grants, which no tenant sees.
`MemoryRoleGrantsDriver` is the dev and test store. Both answer the port's `grant` and also `held`, `list` and
`revoke`. The new `IamStoresConfig` (`iam.iam_stores`) picks the driver, and boot fails when a deployed environment
(`preview`, `staging`, `production`) keeps it in memory. `RoleGrants` is now keyed `iam.RoleGrants`, and
`./contracts` adds the `HeldGrant` type.

Upgrade: run the new `iam` migration, then set `config.iam.iam_stores.grants` to `postgres` in runway for every
deployed environment.
