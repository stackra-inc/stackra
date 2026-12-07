---
"@stackra/runway": patch
---

`runway principals --apply` now renews a caller's key without `--rotate` when its account has no key or its key expires
within 30 days (`SERVICE_PRINCIPAL_SETTINGS.renewWithinDays`, at most half the key life), so a scheduled run keeps
keys from running out and a run that stopped before issuing a key is mended by the next one (STA-3586). The
`ServiceAccounts` port gains `keyExpiry(userId)`, the latest expiry of an account's keys (dates only, never key
material), in the ZITADEL and memory drivers. A key issued but not written into the Worker now stops the run naming
`--rotate`, since the account then holds a key the Worker lacks.
