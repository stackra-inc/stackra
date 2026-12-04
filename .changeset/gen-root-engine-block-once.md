---
"@stackra/cli": patch
---

`stackra gen` at a workspace root whose root runway still carries the removed engine block refuses it once, with
`runway_engine_block_removed`, before any member runs, instead of once per service.
