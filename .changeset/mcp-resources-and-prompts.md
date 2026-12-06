---
"@stackra/mcp": minor
---

`stackra mcp` serves MCP resources and prompts as well as tools, so an assistant whose client has no skills
support still gets Stackra's conventions and recipes from the server. `initialize` now advertises `resources` and
`prompts`. `resources/list` and `resources/read` serve `stackra://guidelines` (the always-on rules of `@stackra/skills`
in full, the rules and skills to read on request, and the steps every change ends with), `stackra://manifest` (every
committed `stackra.manifest.json`) and `stackra://manifest/<member>`, and `stackra://rules/<name>` and
`stackra://skills/<name>`; `resources/templates/list` names the per-item URIs, and an unknown URI answers `-32002`.
`prompts/list` and `prompts/get` serve `add-feature`, `fix-gen-drift` and `explain-refusal`, recipes over the server's
own tools that attach the manifest or skill they need and each end with `stackra gen`, `stackra gen --check` and the
tests (through a `test` tool when the server lists one, otherwise `verify`); an unknown prompt or a missing or invalid
argument answers `-32602` (`feature` takes at most 20 000 characters, `code` 200, pasted text 100 000, of which a
recipe quotes the last 20 000). `ServeLocalMcpOptions` takes an optional `skills` (the agent documents to serve; default
`loadSkillSet()`, read on the first resource or prompt request and read again after a failed load). Manifests are never
read through a symbolic link, and one above 5 MB is refused; an unreadable manifest leaves only its own member out of
`resources/list`. No served text names the engine underneath. The package now depends on `@stackra/skills` and no
longer on `@stackra/runway`, which nothing in it imports any more.

Breaking for anyone who calls a proxied tool by name: the engine's local tools are now listed and called as
`runtime_<name>` instead of `encore_<name>` (for example `encore_call_endpoint` is now `runtime_call_endpoint`, and every
other proxied tool `encore_x` is now `runtime_x`), so no tool name names the engine. The proxy forwards `runtime_x` to
the engine as `x`. No alias is kept: `encore_x` is an unknown tool. MCP clients discover tools by name when they
connect, so a client picks the new names up on its next connection.

Upgrade entry: `mcp-runtime-tool-names`
