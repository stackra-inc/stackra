---
"@stackra/cli": minor
---

`stackra spec gate <ci|check|tasks|plan|lane|branch|dir>` and `stackra spec trace <ci|trace|drift>` run the spec gate
and trace of `@stackra/agents`. `stackra agents sync` now writes every AI tool's files from `.agents/` (it wrote only
`.mcp.json`) and `stackra agents check` fails on drift in any of them. `stackra constitution` writes
`.agents/constitution.md` (was `.flow/constitution.md`).
