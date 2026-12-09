---
"@stackra/runway": patch
---

`runway identity apply` writes into the vault environments the root runway's `vault` section lays out
(`vaultLayoutOf`, STA-3858), so a production run writes to `prod` and preview shares `staging`, where
`runway vault ensure` made the folders. Every issued value goes to this product's own `/runtime`. `bootstrap.vault`
entries now name another product's folder as `{ project, path, names }` and never a vault environment; the
`<project>/<environment>:/<path>` strings are gone (STA-3856).
