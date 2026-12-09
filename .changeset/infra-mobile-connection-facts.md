---
"@stackra/infra-mobile": minor
---

`startScopeMobileJob` takes an optional `connectionFacts` (runway's `MobileConnectionLookup`, ADR 0545) and passes it
on as the white-label job's `connections`. `ScopeMobileJobRequest` keeps `connections` for the scope's own
`ConnectionStore` and no longer inherits runway's port of the same name. Without `connectionFacts`, runway refuses a
build under the scope's own store accounts (fail closed); pass it from the vault's store-connection record.
