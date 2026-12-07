---
"@stackra/mcp": patch
"@stackra/cli": patch
---

The `new` tool of `stackra mcp` takes every kind `stackra new` takes, `app:console`, `app:mobile`, `app:desktop`,
`app:docs` and the feature kinds included. Its old `kind` pattern refused the colon of the app kinds. `serveLocalMcp`
takes the kinds as `newKinds` and lists them as an enum in the tool's `inputSchema`. `stackra mcp` passes the CLI's
own list (`newKinds()`, read from the command's usage), so there is one list and no copy of it (STA-3659).
