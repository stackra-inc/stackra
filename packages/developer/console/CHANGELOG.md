# @stackra/console

## 0.39.0

### Patch Changes

- @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- ef71f40: The local developer MCP behind `stackra mcp` describes only what exists and serves real commands as tools (STA-2873).
  The hand-written `LOCAL_TOOLS` table, which promised manifest sections that do not exist, is gone: every tool is now
  a console command declared `tool` (`DEV_TOOL_COMMANDS`) served through `toolsOf`, so its schema, hints and handler are
  the command's. New tools: `app_info` (the repository's facts), `routes` (HTTP endpoints and app pages), `check`,
  `test`, `typecheck` and `lint` beside `manifest`, `new`, `gen`, `validate` and `verify`, and `@stackra/cli` adds `ls`
  beside `doctor`, `explain` and the database inspections. `new` takes the options of `stackra new` (the feature kinds
  run in the service `member` names) and still lists exactly the kinds the CLI passes as `newKinds`, refusing any other
  before it runs; the seven `design_*` tools are served as before, after the command tools. The runner tools return structured results (Vitest counts and
  failures, TypeScript and oxlint diagnostics by file and line, gen refusals with their fix, `stackra check` findings by
  phase) and take a `member` to run in. Every tool is listed with its MCP hints (`readOnlyHint`, `destructiveHint`,
  `idempotentHint`); a tool that writes is refused with `deployed_target` unless `STACKRA_ENVIRONMENT` says `dev` or
  `test` (an unset value is not local) and the call names no other environment, and `stackra mcp` and `stackra dev`
  set `STACKRA_ENVIRONMENT=dev` themselves when it is unset; the proxied engine tools (`runtime_<name>`) follow `nextCursor`
  across every page. `app_info` reports an unset environment as `name: null, deployed: true`.
  `@stackra/console`'s `tool` option takes `destructive` and `idempotent`, and `ConsoleTool` carries both. `StackraRunner`
  and the CLI's `context.cli` take an optional `{ cwd }`. `@stackra/mcp` exports the `DevToolHost` port.
- 999fbe2: One `Diagnostic` contract for every local MCP tool result (STA-2886). `@stackra/console/contracts` exports
  `Diagnostic` (`phase`, `code`, `severity`, `file`, `line`, `column`, `message`, `fix`, `docsUrl`) and
  `DiagnosticReport` (`ok`, `diagnostics`). Every command tool of `stackra mcp` (its own, and the CLI's `doctor`,
  `explain`, `ls` and `db_*`) now answers `structuredContent` `{ ok, diagnostics, data?, error? }`; the seven `design_*`
  tools keep the stackra-design kit's own result shapes: a failed test, a type error, a lint finding, a gen refusal, a `stackra check`
  finding and the command's own error (a bad input, an unknown member, `deployed_target`) are each one diagnostic, with
  files from the repository root, and a failed run that printed no finding gets `command_failed`. A diagnostic's `code`
  is what `stackra explain` takes (a check finding is `<tool>/<rule>`), and its `docsUrl` is the link gen printed or the
  one `stackra explain <code> --json` gives, looked up once per code; no link is invented for an unlisted code. The full
  plain log of each tool's last run is written to `.stackra/logs/last-<tool>.log` and named in `data.log`.
  `@stackra/mcp/node` no longer exports its own `Diagnostic`; the `check` and `verify` tools answer `report` and their
  findings as diagnostics instead of `findings`.

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 9648943: `stackra db migrate` takes `--release <id>`, the release the run applies (the deploy's version or commit), and passes it to the member's `@stackra/database` runner, whose contract-step release gates compare it; without it the command names `STACKRA_RELEASE`, else the commit the member's checkout is at (`git rev-parse HEAD`, the commit `stackra deploy` ships), so a deploy that runs it in its checkout passes a release by default (STA-1406, ADR 0159 decision 3). The chain is `migrationRelease(option, io, env)`, new in `@stackra/console`, and the member console's `db:migrate` in `@stackra/database` uses it too, so both name the same release. The `DatabaseRunner` type's `migrate` options gain `release?`. Operators: pass `--release <version or commit>` (or set `STACKRA_RELEASE`) in your release step when it runs outside a git checkout; the default `stackra db migrate` in a deploy's checkout does this for you.
- 06dfe27: `stackra explain <code>` explains any code gen, `stackra check` or Runway prints: its cause, its fix, a link to its section of the error-code reference and the command that shows the finding again (`--json` for the data). A `stackra check` finding pasted as printed, `<tool>/<rule>` (`repo-checks/imports`), explains its rule. A mistyped code exits 2 with the closest codes. The local developer MCP serves the same command as its read-only `explain` tool (STA-2891).
  
  Every gen finding now prints a third line, `  docs: <link> (stackra explain <code>)`, linking the code's section of the reference. `@stackra/gen` exports the catalogue behind it: `ERROR_CODES` (copied from the reference page by apps/docs `pnpm error-codes:write`, and checked against it), `ERROR_CODES_PAGE`, `errorCodeEntry`, `errorCodeDocs` and the type `ErrorCodeEntry`.
  
  `@stackra/console`'s `ConsoleConfig` takes an optional `docs`: the link an error screen (and `--json` error) shows when neither the error nor its command names one. `stackra` sets it to the troubleshooting page, so every `stackra` command error carries a docs link.

### Patch Changes

- 16e6993: A fresh app from `stackra create` now passes its own agent, region and runway commands (STA-3462, the CLI 0.34.0
  test report's R5, R6, R8, R9, R14 and R15).
  
  - `stackra agents sync` and `stackra agents check` accept a `CLAUDE.md` that only imports `AGENTS.md`, as the
    starter's documented one does, instead of calling it a conflict. `stackra create` runs the agent sync once when the
    starter carries an `.agents/` source, so the links a starter tarball cannot hold (`.claude/hooks/guard.mjs`) exist
    and the app passes `stackra agents check` as created.
  - `stackra create` asks where staging and production run only when the root runway has something to place. With the
    minimal profile (staging and production still commented out) it asks nothing, warns that an explicit `--region`
    placed nothing, and leaves the region out of the `--json` result.
  - `runway status`, `runway env orphans`, `runway env check --values` and a deploy's workflow dispatches refuse a root
    runway with no `providers.github` in one line ("runway.yaml names no providers.github repository") instead of a
    TypeError.
  - `stackra add` reads the registry's version rows (`{ version, publishedAt, deprecated }`) as version strings, and an
    answer it cannot read is one line naming the field, not the raw schema issue list.
  - `--version` answers on every command, also when the command's own required argument is missing
    (`stackra create --version`).
  - A starter `.tgz` made with macOS tar is read: its AppleDouble `._*` entries are skipped, and a file with no top
    folder is refused with the one-folder shape a `.tgz` must have.
- 030d798: Four fixes from the 0.34.0 CLI test run (STA-3462).
  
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
- c2c1b23: New workspaces and console apps map `@stackra` to the registry's main host, `https://npm.figentra.com/` (STA-2892).
  The registry keeps answering on `https://npm.stackra.figentra.com/`, permanently, and names tarballs on the host a
  request came in on, so an existing `.npmrc` or lockfile keeps working. `stackra doctor` probes the main host and the
  host the workspace `.npmrc` names.
- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 5ef9f71: `@stackra/console` gains shared option sets: a class extending `OptionSet` declares `@Option` fields once, and each
  command that takes them writes `@Options(SomeOptionSet) flags = new SomeOptionSet();`. The command keeps its own name,
  its help lists each shared flag once, a run fills the set instance on the field, and a flag the set shares with another
  option of the command is a `ConsoleDeclarationError`. `CommandField` gains an optional `set` (the command field holding
  the set). The new kind `option_set` (`<name>.option-set.ts`, `<Name>OptionSet`) joins the field-carrying kinds of
  `@stackra/validation`, gen's kind tables and the coding standard's `base-matches-suffix` table (STA-2924).

### Patch Changes

- 5ef9f71: `--no-<x>` is read as its own flag only when a boolean option declares `no-<x>` (`noInfra` is `--no-infra`), where
  `node:util.parseArgs` read it as the negation of `<x>`; any other `--no-<x>` still negates the boolean `--<x>`. A
  command that declares both `<x>` and `no-<x>` is a `ConsoleDeclarationError` (STA-2883).
- 6c6f275: `TextRendererDriver` declares its `context` as a field instead of a constructor parameter property, so the package source typechecks under the `node` TypeScript preset (`erasableSyntaxOnly`). A member on that preset that imports `@stackra/database` (the docs app's task guides) reached this file through it and failed its typecheck with TS1294. Nothing else changes.
- 8a465a8: The internal-name scrub is finished in the published packages (STA-2876). Examples, fixtures, comments, READMEs and
  changelogs use neutral names (`acme`, `bistro`, `/Users/me`) instead of internal product names, the retired Flow's CLI
  and config file names, and the owner's account name; the gen golden fixtures name their Encore cache cluster `acme`.
  
  `@stackra/cli`: `stackra testbed` now defaults to the `~/.ssh/stackra-testbed.pem` key file, the file of the
  `stackra-testbed` key pair that `@stackra/infra-testbed` names by default (`TESTBED_DEFAULTS.keyFile`). A machine that
  keeps the key under another name sets `STACKRA_TESTBED_SSH_KEY` or passes `--key`. The README now lists the current
  defaults (the `figentra` profile and all four regions).
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- 601c9a3: Stackra supports macOS, Linux and Windows through WSL 2, and says so (STA-2899). `stackra doctor`, the quick check of
  `stackra dev` and the machine check `stackra create` runs now open with a "supported system" line: a warning on native
  Windows (run `wsl --install` and work inside the distribution) and on WSL 1 (`wsl --set-version <distribution> 2`),
  never a failure. The two process runners, `runProcess` in `@stackra/cli` and `NodeProcessRunnerDriver` in
  `@stackra/console`, start tools through cross-spawn, so on Windows a `.cmd` shim such as `pnpm.cmd` starts by its bare
  name with every argument escaped for cmd.exe, instead of `stackra create` failing at "Installing with pnpm" with exit
  127; elsewhere nothing changes. `runProcess` leaves one `PATH` key (Windows spells it `Path`), so the
  `node_modules/.bin` folders still come first. `stackra new` writes a `clean` script that runs under any shell (`node -e`
  with `rmSync`, no `rm -rf`), the scaffold formats through cross-spawn, and `stackra-console create` installs through the
  process port.
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- be4a198: Engine additions for CLIs moving onto the console engine (ADR 0506 amendment of 2026-11-03, STA-2093). Three are
  opt-in: `createConsole({ json: "bare" })` makes `--json` write the command's data alone as one line, with stdout empty
  on an error and human output, the problem screen and the `-v` echo on stderr (only for JSON an ADR froze, as
  testbed's); `io.process.run(..., { inherit: true })` lets a child share the standard streams without a terminal
  (stderr only under `--json`); and `requireCommand: true` makes an invocation that names no command exit 2.
  
  Changes for every console: a registry value option may come before the command name (`testbed --box 2 ssh`), so the
  token after such a flag is now its value, not the name (`cli --out deploy ./dist` used to run `deploy` with
  `--out=./dist`); `io.process` refuses an `inherit` or `interactive` child while the run holds a secret value, list and
  number values included; the output listener receives redacted chunks; and an explicit `secret: false` overrides the
  secret-like name guess.

### Patch Changes

- 9bb5d55: A text prompt's default can be accepted with Enter when the field has a constraint: the Clack prompter checks the
  default rather than the empty input (`--name must be at least 3 characters, got ""` no longer blocks it).
- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Minor Changes

- 1677615: Clack (`@clack/prompts` 1.8.1) is the interactive prompter: `nodePorts()` asks through `clackPrompter`, and
  `terminalPrompter` stays as a driver (STA-1966, owner approval 2026-11-02).
  
  `@Argument` and `@Option` take `prompt` and `choices`.
  
  - **Prompted fields:** a prompted field the invocation leaves out is asked for while interactive. A flag is a confirm,
    a field with choices is a select (a multiselect for a `@List`), a secret is a password, and anything else is text
    checked like a command-line token.
  - **Without a terminal:** a prompted field takes its default, or the run exits 2 naming the option.
  - **Arguments:** a prompted argument is no longer required on the command line.
  - **Choices:** a value outside a field's `choices` is a usage error.
- 1677615: Live screens:
  
  - **`io.output.live({ title, rows })`** redraws rows that are pending, running or settled, then writes their final
    checklist. A row still running is written as skipped, a failed row exits 1, and the settled rows are the `--json`
    data (STA-1966).
  - **`InkRendererDriver`** (in `@stackra/console/node`, bound by `nodePorts()`) draws live views, spinners, progress bars
    and running tasks through Ink 8 while output animates, and ends each one in the text driver's static lines.
    - Ink and React are imported only the first time a live part animates.
    - If they cannot load, the text output stands.
    - Off a colour terminal, the driver is the text driver.
- 1677615: One command definition serves the CLI, `--json` and the local developer MCP (STA-1966, ADR 0282 decision 5 as
  amended).
  
  - **Marking a tool:** `Command({ tool: true | { readOnly } })` marks a command for the local MCP.
  - **`toolsOf(config, ports)`** gives each such command:
    - an MCP-safe name (`spec:status` becomes `spec_status`);
    - a JSON Schema derived from its fields (kinds, bounds, patterns, choices, required arguments);
    - an `invoke` that runs it through the same kernel with `--json` and no prompts. Values never read as flags.
  - **`serveLocalMcp({ tools })`** serves these with the command's own document as `structuredContent`. One that is named
    like a built-in tool replaces it.
  
  Tenant tools stay on the action's own path through the `ai` service (ADR 0155).
- 1677615: `Command({ passthrough: true })` is for migration only (ADR 0500 decision 7, STA-1966).
  
  - **Raw tokens:** a ported command that still parses its own flags gets every token after its name in `io.rest`,
    `-n` and `--json` included.
  - **Still the kernel's:** routing, `--help`, `help <cmd>` and the error screen.
  - **No fields:** a passthrough command declares no fields.
  - **Tracking:** `passthroughCommands(commands)` in `@stackra/console/testing` lists the commands still in this
    state, so a CLI's test pins the list until it is empty.
  
  `io.stdout` and `io.stderr`, also migration only, are the run's raw streams, for a ported command whose output must
  stay byte for byte as it was.
- 1677615: Commands run child processes through `io.process.run(command, args, options)`, over a new `ProcessRunner` port
  (STA-1966).
  
  - **Output:** a child's output is captured and shown only under `--verbose`, with the command's secret values
    redacted.
  - **Failure:** a non-zero exit throws a `CommandError` carrying the output. A failed `io.output.task` line shows the
    last 20 lines under it, and the whole output appears only under `--verbose`.
  - **Interactive children:** `interactive: true` hands the terminal to the child, and is refused, naming the command,
    when the run is not interactive.
  - **Working directory:** `io.cwd` is the run's working directory, from `ConsolePorts.cwd`, which is now required.
    `nodePorts()` sets it and binds `NodeProcessRunnerDriver`.
  - **Testing:** `@stackra/console/testing` adds `MemoryProcessRunnerDriver`, and `runCommandForTest` takes `process` and
    `cwd`.
- 1677615: Output goes through a `Renderer` port, and the new `TextRendererDriver` is the default (STA-1966). A command and the
  kernel are unchanged when a driver is swapped (`ConsolePorts.renderer`, and `runCommandForTest`'s `renderer` option).
  
  New components:
  
  - **Status tables:** `io.output.table({ columns, rows, groupBy })`. Status cells read `✓ ok`, `⚠ warn` and `✗ fail`,
    and the widest text column is cut to fit the width.
  - **Checklists:** `io.output.checklist({ rows })`, grouped, with fix lines and a summary. A failed row exits 1.
  - **Trees:** `io.output.tree(nodes)`.
  - **Problems:** `io.output.problem(...)` and `io.output.present(data)`.
  - **`CommandError`:** carries `why`, `fix`, `docs` and `detail`.
  
  Output changes:
  
  - Every failure now renders as one boxed problem. The stack, causes and raw detail show only under `--verbose`.
  - The `--json` error gains `why`, `fix` and `docs`.
  - Table and checklist rows are the `--json` data, extra fields kept.
  - A non-zero exit without an error writes `{ "ok": false, "data": ... }`.
  - Data a command returns without writing is presented.
  - Warning and error lines use `⚠` and `✗`.
  - `displayWidth` counts a text-presentation pictograph (`⚠`) as one column.
  
  `CommandStructure`, `CommandField`, `ValueKind`, `NoteTone`, `Spinner` and `Progress` move to
  `@stackra/console/contracts`.
- 2256bf6: The kernel routes every invocation to one intent (the list, the version, a command's help, a run or a usage
  problem) before any container exists (STA-1966).
  
  - `help <command>` prints the command's help and never runs it, as `--help` and `-h` already did. A command can no
    longer be named `help`.
  - Spaced names run `:`-joined commands, longest match first, so `acme mcp sync` runs `mcp:sync`.
  - `Command({ group, docs, examples })` is new:
    - the command list shows a command under its `group` (its namespace when it has none);
    - help ends with the examples and the docs link.
  - Off a terminal, the command list starts with the name and version.
- 1677615: Tab completion for every console (STA-1966):
  
  - **The script:** `<bin> completion bash|zsh|fish` prints a script; source it in the shell's profile.
  - **The callback:** the script's hidden `<bin> complete -- <words>` answers with:
    - command names and spaced subcommands (`mcp sync`);
    - each command's options and the global options;
    - choice values.
  
    Hidden commands are left out.
  
  - **Behind a port:** the `Completions` port (`@stackra/console/contracts`) carries this. `TabCompletionsDriver`
    (Bombshell Tab, `@bomb.sh/tab` 0.0.22) is bound by `nodePorts()`, and `runCommandForTest` takes `completions`.
  - **Reserved names:** `completion` and `complete` are built in, like `help`; no command may take their names.

### Patch Changes

- 1677615: `stackra validate` findings in `@stackra/console` (STA-1966):
  
  - `CommandClass` takes `never[]` collaborators, so the `no-explicit-any` disable is gone.
  - `AGENTS.md` gains its PII section.
  - The `create` template's NodeNext imports keep their `.ts` extension without tripping ADR 0233's rule.
  - knip sees the `stackra-console` bin entry (STA-1985).
  - `@stackra/cli`'s duplicate-export check allows console's `Spinner`, `STACKRA_THEME`, `findCommand`, `runCommand` and
    `shapeArabic`, each with its reason.
- 4fcb66d: `stackra create <directory>` makes a new Stackra app in an empty folder: the banner, then the name, npm scope, edition
  and package manager (each also a flag; `--yes` takes the defaults), the `@stackra/starter` profile from the Stackra
  registry (or `--starter <dir|tgz>`), the doctor's checks for what the profile needs, then install, `stackra gen` shown
  as a tree of what it wrote, type-check, tests and the first commit. `@stackra/console/node` exports `tarballSpecs`.
- @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Minor Changes

- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).
- 3c30885: Add `@stackra/console`: the `Command` kind with `@Argument` and `@Option` fields, `createConsole`, themed output
  (gradient banner, notes, tasks, spinners, progress, tables), prompts on `node:readline`, plain and `--json` modes,
  right-to-left-safe widths, the `runCommandForTest` harness and the `stackra-console create` scaffolder.
  `@stackra/validation` lets its field decorators mark commands.

### Patch Changes

- ef987d9: The LICENSE names the legal holder, Figentra Technologies L.L.C. (STA-1870).
- a8c358a: The audit-settle delay unrefs its timer by shape, so the file type-checks where `setTimeout` is the DOM `number` form.
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0

Written by Changesets on release; never edited by hand.
