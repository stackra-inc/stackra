---
"@stackra/cli": minor
"@stackra/agents": minor
---

`stackra create` and the new `stackra agents setup` run with no one to answer, for scripts, CI and agents' sandboxes
(STA-3624).

- `stackra create --registry <url>` names the registry the starter comes from and the app's `.npmrc` maps; without it
  the registry is chosen as before. A value that is not a URL exits 2 before any question.
- `--yes` now also answers the machine check's "create anyway?", so a terminal run with `--yes` never stops there.
- Every child step of `create` runs with `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` and `GIT_TERMINAL_PROMPT=0`: no step gets
  standard input, so a question there could never be answered.
- `stackra agents setup --target claude-code|opencode|cursor|codex` (repeatable) makes each tool's folder, writes what
  the tool needs that `agents sync` does not (OpenCode's `opencode.json` and guard plugin, Cursor's `.cursor/mcp.json`),
  then syncs. Without a terminal a missing `--target` exits 2 naming the flag; a conflict, a broken `.mcp.yaml` or
  drift the sync cannot fix (an OpenCode guard plugin that does not run the guard) exits 1.
- `@stackra/agents` adds `setupAgents`, `AGENT_SETUP_TARGETS`, `opencodeConfig`, `cursorMcpConfig` and
  `readMcpServers`, and ships the OpenCode guard plugin as `assets/opencode/guard-plugin.mjs`.
