---
"@stackra/infra-mobile": patch
"@stackra/integrations": patch
"@stackra/runway": patch
---

Bring your own store accounts for member apps (STA-3666). `@stackra/infra-mobile` adds the two Connection kinds ADR
0439 names: `AppStoreConnectConnection` (key id, issuer id, and the private key as the secret `ASC_API_PRIVATE_KEY`)
and `GooglePlayConnection` (service account e-mail, key id, and the private key as the secret
`GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`), with their Integrations under `app_stores`. Each `check()` proves the key against
the store API before the connection store keeps it, and `findApp` says whether the account holds an app.
`storeConnectionsOf` reads the running scope's connections, and `startScopeMobileJob` (`./node`) is the job a tenant
starts: it builds under the scope's own accounts, falls back to the platform's only when allowed, and refuses an
own-accounts job without them, or after one is revoked. Runway's white-label event and variant carry the tenant's own
EAS project (`eas.project`, `slug`, `owner`), which the build's Expo config uses instead of the entry's.
`@stackra/integrations`'s `ConnectionFields` leaves out read-only members (a getter such as a store-account
connection's `store`), so `connect` and `makeConnection` ask only for the fields a connect form fills.
