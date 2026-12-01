---
"@stackra/agents": minor
---

New package: the spec gate and trace of ADR 0502 (`runSpecGate`, `runSpecTrace`, every rule pure and exported) and
`syncAgents`, which writes every AI tool's files (Claude Code, OpenCode, `CLAUDE.md`, `.mcp.json`, Cursor and Codex
where their folders exist) from the one source `.agents/`, configured by `.agents/agents.yaml`. Ported from Figentra
Flow 0.11.0 with the same rules.
