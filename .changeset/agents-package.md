---
"@stackra/agents": minor
---

New package: `syncAgents` writes every AI tool's files (Claude Code, OpenCode, `CLAUDE.md`, `.mcp.json`, Cursor and
Codex where their folders exist) from the one source `.agents/`, configured by `.agents/agents.yaml`. The projection
was ported from Figentra Flow 0.11.0; Flow's spec gate and trace were not kept (see the retirement note in this
release).
