---
"@stackra/identity": minor
---

Postgres drivers for `ApiKeyStore`, `ServicePrincipals` and `AutomationPrincipals` (ADR 0541). API keys rest in
`identity.api_keys` as the SHA-256 of the key only: the driver and a check constraint refuse anything else. Service
principals rest in `identity.service_principals`, automation principals in `identity.automation_principals`. Each
table is tenant-owned under the forced policy, with platform rows kept under a null tenant. The gateway finds a key by
its hash, and a service token its principal by subject, through a `SECURITY DEFINER` lookup that returns ids only,
then reads the row inside its tenant. The new `IdentityStoresConfig` (`identity.identity_stores`) picks each driver,
and boot fails when a deployed environment (`preview`, `staging`, `production`) keeps any of them in memory.
`ApiKeyStore` now declares its port key, so `DriverName<ApiKeyStore>` is `"memory" | "postgres" | "service"`.

Upgrade: run the three new migrations (`identity.0003` to `0005`; the migrating role needs `CREATEROLE` for the
system functions), then set `config.identity.identity_stores.apiKeys` (`postgres`, or `service` in a service that
reads keys from identity) and `.automationPrincipals` to `postgres` in runway for every deployed environment.
`.servicePrincipals` defaults to `config`, the configured callers (STA-3565), and takes `postgres` only in a service
that keeps its principals in the table.
