---
"@stackra/identity": minor
"@stackra/gen": minor
---

A service now accepts other services' calls from a configured list (STA-3565). The new `ConfigServicePrincipalsDriver`
(`config`) answers the `ServicePrincipals` port from `ServicePrincipalsConfig.principals`
(`identity.service_principals`), one row per calling service: its token subject, its `svc_` id, its
`<product>.<member>` key and, for a tenant-bound service, its tenant. Runway renders the list per receiving service, so
adding a caller is configuration, not code. Gen binds the driver by default in any service that declares
`@stackra/app` and `@stackra/identity`. An empty list, the default, refuses every service token, as before; user tokens
still pass. The driver does no I/O and imports no Node-only module, so it also runs on the Workers target.
