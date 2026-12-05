---
"@stackra/runway": patch
---

`holdsEngineBlock(document)` is exported from the package entry, so `@stackra/cli` finds the removed engine block with
Runway's own detector and reports it with Runway's own `ENGINE_BLOCK_REMOVED` text.
