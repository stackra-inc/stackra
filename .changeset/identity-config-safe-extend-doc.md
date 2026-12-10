---
"@stackra/identity": patch
---

`IdentityConfig$`'s contract now says that a member's generated override extends it with `safeExtend`, which keeps the dev-only refusal on its object (STA-4029). No behaviour changes.
