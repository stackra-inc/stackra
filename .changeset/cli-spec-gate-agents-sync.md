---
"@stackra/cli": minor
---

`stackra agents sync` now writes every AI tool's files from `.agents/` (it wrote only `.mcp.json`) and
`stackra agents check` fails on drift in any of them. `stackra constitution` writes `.agents/constitution.md` (was
`.flow/constitution.md`).
