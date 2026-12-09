---
"@stackra/tenancy": none
---

Tests only, no release: the scope tree guard names IAM's durable role grants store as a reader of the `ScopeTree` port, and ADR 0239's table of allowed system readers gets its row: it checks the node a grant names before a write (STA-2796).
