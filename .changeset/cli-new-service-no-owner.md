---
"@stackra/cli": patch
---

`stackra new service` writes no `Owner: release-operations` line into the member's `tsconfig.json` and `turbo.jsonc`
headers (A37): the house header has no owner field.
