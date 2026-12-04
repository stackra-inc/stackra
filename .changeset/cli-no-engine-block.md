---
"@stackra/cli": minor
---

BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading. The release
providers no longer read an app id from the root runway, so no engine-cloud provider is built from it; a target
naming that destination is refused, as any destination no provider serves.

`stackra new service` writes no `Owner: release-operations` line into the member's `tsconfig.json` and
`turbo.jsonc` headers (A37): the house header has no owner field.
