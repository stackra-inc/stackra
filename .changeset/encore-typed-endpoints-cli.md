---
"@stackra/cli": patch
---

`stackra encore:prepare` keeps Encore's own `"~encore/*": ["./encore.gen/*"]` tsconfig path when a service has it, so a
service in typed Encore mode keeps the path its generated `~encore/auth` import needs (STA-2934).
