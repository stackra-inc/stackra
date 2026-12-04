---
"@stackra/repo-checks": minor
---

A shell line under `templates/<name>` is a member (A50, ADR 0441 and 0481 as amended on 2026-12-04): its tier is
`tier:app`, its name `@stackra/stackra-<name>` (the line `stackra/<name>`), it keeps core's MIT `LICENSE` although
apps are unlicensed, and its TypeScript is member source for the import rule.
