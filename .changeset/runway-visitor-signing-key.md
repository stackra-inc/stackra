---
"@stackra/runway": patch
---

Runway makes the visitor signing key in every environment (STA-3968). `vaultLayoutOf` adds
`STACKRA_VISITOR_SIGNING_KEY` (`hmac-key`) and `STACKRA_VISITOR_SIGNING_KEY_PREVIOUS` (`rotation-slot`) to the layout
unless the `vault` section declares them, so `runway vault ensure` makes them once. `runway validate` refuses a
declaration of the key whose `environments` list leaves out `preview`, `staging` or `production`
(`checkVisitorSigningKey`), and warns a root with deployed environments and no `vault` section
(`visitorSigningKeyWarnings`).
