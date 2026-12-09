---
"@stackra/gen": patch
---

Gen's `ERROR_CODES` lists the transport's three upstream refusals (STA-3923): `upstream_failed`, `upstream_unreachable` and `upstream_refused`, each with its cause and fix, so `stackra explain` and the MCP's `explain` tool answer for them.
