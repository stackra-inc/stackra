---
"@stackra/identity": patch
---

`useSession` reports a failed session load through `reportOnce`, so an error reported elsewhere is not sent twice (STA-3953).
