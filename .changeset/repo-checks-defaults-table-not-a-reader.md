---
"@stackra/repo-checks": patch
---

`stackra validate --repository` no longer reports Runway's root defaults table as a reader of a field that nothing
reads yet: the table names `ttl` only to give it a built-in value, as a schema constant does.
