---
"@stackra/runway": patch
---

`runway data` reads its vault environment from the root runway's `vault` section alone, as its contract says
(STA-3858). It used to build the whole vault layout from the unparsed file, and since the tenant root key ring step
(STA-3856) that layout also reads the root's `environments`, so a file or caller without them failed with
`Cannot read properties of undefined`. The layout and the data step now share `vaultEnvironmentOf`, so they still name
the same vault environment.
