---
"@stackra/cli": patch
"@stackra/console": patch
"@stackra/mcp": patch
---

Four fixes from the 0.34.0 CLI test run (STA-3462).

- A prompt whose input ends before it is answered (a terminal that went away, or a script that feeds fewer answers
  than the run asks for) now exits 2 with `No answer to "<question>": the input closed`, instead of exit 13 and
  Node's "unsettled top-level await" warning. The new `PromptInputClosedError` (a `UsageError`) is exported from
  `@stackra/console`, and the prompt shows the cursor again. `terminalPrompter` does the same.
- `stackra mcp` answers every request it already received when its input ends, so a client that pipes its requests
  (`printf … | stackra mcp`) gets the `tools/list` answer before the server exits. A last line without its newline
  is read too. SIGTERM or SIGINT still stops it at once, even while it finishes those answers; `connectMcp` takes
  an optional abort signal for this.
- `stackra console <member> <command>` and a member command run at the top level keep the module runner open until
  the command settles, so a command that imports a module while it runs no longer fails with "Vite module runner has
  been closed".
- `stackra encore:prepare` runs only in a service (a `stackra.config.ts` that calls `defineService`). At the
  workspace root, or in an app, package or worker, it refuses and writes nothing; before, it pinned a runtime
  package in the root package.json.
