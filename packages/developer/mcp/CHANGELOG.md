# @stackra/mcp

## 0.39.0

### Patch Changes

- Updated dependencies [eb5fe8b]
  - @stackra/runway@0.39.0
  - @stackra/console@0.39.0
  - @stackra/repo-checks@0.39.0
  - @stackra/skills@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/logger@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [9e9d8eb]
- Updated dependencies [7b479cf]
  - @stackra/runway@0.38.0
  - @stackra/repo-checks@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/console@0.38.0
  - @stackra/skills@0.38.0
  - @stackra/logger@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/console@0.37.1
  - @stackra/repo-checks@0.37.1
  - @stackra/runway@0.37.1
  - @stackra/skills@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/logger@0.37.1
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
- 5c1899e: `stackra mcp` serves the seven design tools of the stackra-design kit: `design_components`, `design_component`,
  `design_search`, `design_icons`, `design_tokens`, `design_rules` and `design_check`, with the kit's names, inputs and
  result shapes. They read the installed `@stackra/ui` (the default icon registries) and `@stackra/tokens` (the web
  theme), and the components contract and hard rules of the `stackra-ui` skill (`STACKRA_UI_SKILL_DIR`, else the
  project's skill folders). They are headless: `design_check` runs the project's own `tsc --noEmit` and the board lint,
  reads only under the working directory (a solution tsconfig's references included) and writes nothing; each compiler
  run stops after five minutes (`timeoutMs`), so a hung compiler never hangs the server. `./node` exports
  `nodeDesignSources`, the file-system driver of the `DesignSources` port, and `checkBoards`, the board check, for a host
  that runs it as a gate (STA-3660).

### Patch Changes

- 1b8afaf: The `new` tool of `stackra mcp` takes every kind `stackra new` takes, `app:console`, `app:mobile`, `app:desktop`,
  `app:docs` and the feature kinds included. Its old `kind` pattern refused the colon of the app kinds. `serveLocalMcp`
  takes the kinds as `newKinds` and lists them as an enum in the tool's `inputSchema`. `stackra mcp` passes the CLI's
  own list (`newKinds()`, read from the command's usage), so there is one list and no copy of it (STA-3659).
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [ef71f40]
- Updated dependencies [dac959f]
- Updated dependencies [999fbe2]
- Updated dependencies [c9b8037]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [74087a7]
- Updated dependencies [79db420]
- Updated dependencies [11ecbb1]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [d855108]
- Updated dependencies [1ff0cb6]
- Updated dependencies [f67e722]
- Updated dependencies [7fd114b]
- Updated dependencies [e8c0bf2]
- Updated dependencies [cbc58a2]
- Updated dependencies [607d63b]
- Updated dependencies [d114007]
- Updated dependencies [fa3ae59]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [66f4d11]
- Updated dependencies [78766ae]
- Updated dependencies [12b5b1e]
- Updated dependencies [caed5a9]
- Updated dependencies [1d4fa1d]
- Updated dependencies [dff2483]
- Updated dependencies [6de7369]
- Updated dependencies [b4266e3]
- Updated dependencies [6b7072c]
- Updated dependencies [48f64bb]
- Updated dependencies [91075e4]
- Updated dependencies [dc7315a]
- Updated dependencies [e945ca2]
- Updated dependencies [c3f4c2e]
- Updated dependencies [7996edf]
- Updated dependencies [3b38a38]
- Updated dependencies [f921977]
- Updated dependencies [f4efc7c]
- Updated dependencies [74087a7]
- Updated dependencies [e8d4e36]
- Updated dependencies [daf2fba]
- Updated dependencies [92c12b9]
- Updated dependencies [256d144]
- Updated dependencies [fd69880]
- Updated dependencies [4157792]
- Updated dependencies [f18c259]
- Updated dependencies [f30737a]
  - @stackra/runway@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/repo-checks@0.37.0
  - @stackra/console@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/logger@0.37.0
  - @stackra/skills@0.37.0

## 0.36.1

### Patch Changes

- @stackra/skills@0.36.1
  - @stackra/contracts@0.36.1

## 0.36.0

### Patch Changes

- @stackra/skills@0.36.0
  - @stackra/contracts@0.36.0

## 0.35.0

### Minor Changes

- f697ee7: A coding agent can now look at the local database the way the app reads it (STA-2906). Three read-only inspections in
  `@stackra/database/node` (`describeSchema`, `queryInScope`, `migrationStatus`) back the new `stackra db:schema`,
  `stackra db:query <scope> <sql>` and `stackra db:migrations:status` commands, which `stackra mcp` serves as the
  `db_schema`, `db_query` and `db_migrations_status` tools. `db_query` runs one SELECT in a READ ONLY transaction as the
  app's role, with `app.tenant_id` set to the tenant's scope id given for that transaction only, a row limit (100, at most 1000) and a
  statement timeout, so a table under row-level security answers that tenant's rows instead of none. It refuses a role
  that can bypass row-level security (pass the service's runtime role with `--role` on a superuser connection), a query
  that calls `set_config`, and a second statement (the query runs on the extended protocol). Every inspection reads local
  dev and the testbed only: `STACKRA_ENVIRONMENT` must be `dev` or `test`, and in dev the connection must reach this
  machine; with no `DATABASE_URL` set, the CLI asks the delivered, pinned engine for the member's local database.
  `db:migrations:status` takes no lock and creates no table, and flags a migration edited after it ran. A `.mcp.yaml` now
  fails on a separate local Encore server (`separate_encore_server`, ADR 0334 rule 8): `stackra mcp` is the one Encore
  path. Remove an `encore` entry that runs `encore mcp`; the remote `encore-cloud` entry stays. The proxied
  `runtime_query_database` now says in its description that it runs with no tenant set, so a table under row-level
  security answers no rows there, and points to `db_query`.

### Patch Changes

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
- aeef5a4: `stackra mcp` ends on SIGTERM and SIGINT. A client stops a stdio MCP server with a signal, but the server kept reading standard input after the console kernel had already answered the signal, so the process stayed running (it left a process behind on every client shutdown) until stdin closed. `CliContext` now carries the run's abort `signal` (`runBody` passes the command's), `serveLocalMcp` takes it and closes its input on abort (resolving and closing the engine tools proxy as a disconnect does), and `stackra mcp` exits 143 on SIGTERM and 130 on SIGINT within milliseconds.
- Updated dependencies [16e6993]
- Updated dependencies [31613c2]
  - @stackra/skills@0.35.0
  - @stackra/contracts@0.35.0

## 0.34.0

### Minor Changes

- 44fe750: `stackra mcp` serves MCP resources and prompts as well as tools, so an assistant whose client has no skills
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
- 3f8ee6b: `stackra mcp exec` keeps MCP server secrets off argv (STA-1617). Name each secret with
  `stackra mcp exec --env NAME[,NAME…] -- <command>`: sops decrypts it into the server's environment, where the server
  reads it, so no value shows in a process listing. A `$NAME` reference on the server's command line is now refused by
  `mcpExecCommand` and by the `.mcp.yaml` check (new issue code `secret_on_argv`); `McpExecOptions` gains `secrets`.
  Migrate `--api-key $X` to `--env X --` (the server reads its environment), and a header token to mcp-remote's
  `--header-file` with a `${X}` placeholder. The repository's secrets rule (`.agents/rules/secrets.md`) says the same.

### Patch Changes

- a652bc6: `stackra mcp exec` names what it needs when no secrets checkout is given: `STACKRA_SECRETS_DIR`, default
  `~/.stackra/secrets`, instead of one organisation's repository.
- 576792e: `stackra mcp` starts the engine's tools server in the service folder that holds the app file `stackra gen` wrote, not at the repository root where gen refuses to keep one, so the engine finds its app and the proxied tools appear. The app id now comes from that app file, never from the runway file; an empty or missing id leaves `--app` out, and the engine serves the app of its folder. Every case that does not start (no app file, an unreadable one, a missing engine, no answer in ten seconds) prints one line saying why, which names no engine and, without an app file, says to run `stackra gen`. The README says where the app file is looked for: `services`, its members, then their sub-folders, level by level in name order, with dot folders, `node_modules` and gen's folders skipped and links never followed.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [ba14c68]
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [2f1e2c2]
  - @stackra/skills@0.34.0
  - @stackra/contracts@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
  - @stackra/runway@0.33.1
  - @stackra/contracts@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [0f7448f]
- Updated dependencies [c7144a0]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/runway@0.33.0

## 0.32.0

### Patch Changes

- @stackra/runway@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [5585893]
- Updated dependencies [ebfd942]
- Updated dependencies [670f75c]
  - @stackra/runway@0.31.0
  - @stackra/contracts@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [0765ecc]
- Updated dependencies [f4df473]
  - @stackra/contracts@0.30.0
  - @stackra/runway@0.30.0

## 0.29.0

### Patch Changes

- @stackra/runway@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/runway@0.28.0
  - @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/runway@0.27.0
  - @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/runway@0.26.0
  - @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/runway@0.25.0
  - @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/runway@0.24.0
  - @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- @stackra/runway@0.23.0
  - @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- @stackra/runway@0.22.0
  - @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [2974e54]
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/runway@0.21.0
  - @stackra/contracts@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [671c9fd]
- Updated dependencies [3b48b0f]
  - @stackra/runway@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- bac874e: The last Infisical uses in the developer packages move to sops and figentra/secrets (ADR 0525).
  
  - `stackra mcp exec -- <argv>` decrypts each `$NAME` the command names with `sops exec-env` from the `agents` scope of
    the local figentra/secrets clone (`$STACKRA_SECRETS_DIR`, default `~/.stackra/secrets`), one nested call per secret,
    instead of `infisical run`. Its `--env` and `--path` flags are gone; `McpExecOptions` is now `{ secretsDir? }`.
  - Mobile onboarding no longer writes the FCM key to a vault: it goes only to EAS, its one reader, and running the
    `push` step again replaces a lost key. `InfisicalVaultWriterDriver` is removed, and `MobileOnboardRequest` has no
    `vault` port. A missing root-kit name prints `pnpm secrets:put <NAME> --scope ci/production/store` as its owner step.
  - gen's `env` manifest rows no longer carry `home` (the Infisical folder `/runtime/<member>`), and the field is gone
    from the `StackraManifest` type; runway already ignored it. Products regenerate their manifests after the release.
  - `stackra dev --tunnel` names the sops way to start with `CLOUDFLARE_TUNNEL_TOKEN`, and the service template's
    `runway.yaml` header names figentra/secrets.

### Patch Changes

- e105174: The infrastructure and developer packages describe sops and figentra/secrets instead of Infisical (ADR 0525).
  
  - `@stackra/infra-aws-runtime`: the RDS Proxy login secret's description names the vault, not Infisical, so the next
    apply updates that description in place. The docs name the vault and runway's secrets sync.
  - `@stackra/infra-tools`: the tools-stack secrets sync is the vault's (`secretsSync` keeps its shape: `source`,
    `principal`, `externalId`); the missing external id error names the secrets sync.
  - `@stackra/infra-github`, `@stackra/infra-cloudflare`, `@stackra/infra-identity`, `@stackra/infra-observability`,
    `@stackra/runway`, `@stackra/mcp`, `@stackra/cli`, `@stackra/fiscal`, `@stackra/licensing`: docs and comments only.
    `githubPlan` still turns `providers.infisical` into the `INFISICAL_*` CI variables until plan phase P6.
- Updated dependencies [58e3066]
- Updated dependencies [2933e48]
- Updated dependencies [bac874e]
- Updated dependencies [e105174]
- Updated dependencies [c239773]
- Updated dependencies [414586e]
- Updated dependencies [7a83de3]
- Updated dependencies [1f33c82]
  - @stackra/contracts@0.19.0
  - @stackra/runway@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [baee3a3]
  - @stackra/runway@0.18.1
  - @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [15cd10c]
- Updated dependencies [dbf1c33]
  - @stackra/runway@0.18.0
  - @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- Updated dependencies [2da4d9d]
  - @stackra/runway@0.17.2
  - @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- @stackra/runway@0.17.1
  - @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- Updated dependencies [4c6bf13]
  - @stackra/runway@0.17.0
  - @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [89d4633]
- Updated dependencies [08be546]
  - @stackra/runway@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/runway@0.15.0
  - @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [fda1d53]
  - @stackra/runway@0.14.4
  - @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- Updated dependencies [3ccf74a]
- Updated dependencies [64e4840]
  - @stackra/runway@0.14.3
  - @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- @stackra/runway@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [857a7fb]
  - @stackra/runway@0.14.1
  - @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [54e05c6]
  - @stackra/runway@0.14.0
  - @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [dc4b3f0]
- Updated dependencies [5d10209]
- Updated dependencies [6e61084]
  - @stackra/runway@0.13.0
  - @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [e36505c]
  - @stackra/runway@0.12.0
  - @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/runway@0.11.1
  - @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [46951df]
  - @stackra/runway@0.11.0
  - @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [a15cacf]
- Updated dependencies [4c0eead]
- Updated dependencies [4749967]
- Updated dependencies [f511762]
- Updated dependencies [e57b9a1]
- Updated dependencies [ea40871]
- Updated dependencies [0d65e3f]
- Updated dependencies [242ebe4]
- Updated dependencies [242ebe4]
- Updated dependencies [0d65e3f]
- Updated dependencies [c4348cd]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
  - @stackra/runway@0.10.0
  - @stackra/contracts@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2aeaec8]
- Updated dependencies [5030040]
- Updated dependencies [93bb1e7]
- Updated dependencies [b0d6fcc]
- Updated dependencies [2e43c48]
- Updated dependencies [2e43c48]
- Updated dependencies [ca1614e]
- Updated dependencies [bd3f314]
  - @stackra/runway@0.9.0
  - @stackra/contracts@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [02c47c3]
- Updated dependencies [67e7e8f]
  - @stackra/runway@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/runway@0.7.1
  - @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/runway@0.7.0
  - @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/runway@0.6.1
  - @stackra/contracts@0.6.1

## 0.6.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [67dac91]
- Updated dependencies [0183006]
- Updated dependencies [a736fb5]
- Updated dependencies [b74c373]
- Updated dependencies [2ed03e2]
  - @stackra/runway@0.6.0
  - @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/runway@0.5.1
  - @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [f7321ea]
  - @stackra/runway@0.5.0
  - @stackra/contracts@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [1a09488]
- Updated dependencies [d065062]
- Updated dependencies [d63eb09]
- Updated dependencies [2e94f1e]
  - @stackra/contracts@0.4.0
  - @stackra/runway@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [ae08e09]
- Updated dependencies [4ed7315]
- Updated dependencies [d53babc]
  - @stackra/contracts@0.3.0
  - @stackra/runway@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
- Updated dependencies [3e4c408]
- Updated dependencies [a4b8844]
- Updated dependencies [d37c08f]
  - @stackra/contracts@0.2.0
  - @stackra/runway@0.2.0

## 0.1.0

### Minor Changes

- 2787c1e: Add `@stackra/mcp`, the local developer MCP of ADR 0282: `parseMcpConfig` and `renderMcpJson` check a `.mcp.yaml`
  (kebab-case server names; a `$NAME` secret only after `stackra mcp exec --`, never in env or a remote server; npx
  packages pinned to an exact version) and render the `.mcp.json` Claude Code reads, with `syncMcpConfig` and
  `checkMcpConfig` behind `stackra mcp sync` and `stackra agents check`; `mcpExecCommand` and `execWithSecrets` start a
  server under `infisical run` so its shell expands each secret without the value passing through Stackra; and
  `serveLocalMcp`, the stdio server behind `stackra mcp`, offers the `manifest`, `new`, `gen`, `validate` and `verify`
  tools (every command through the CLI's runner) and proxies the local Encore tools under `encore_`.
- 835e1d2: `filterTools(tools, access, scope)` filters by role and record scope, drops a tool the AI permission matrix sets to off,
  and marks an unentitled tool `locked: true` instead of returning a separate `locked` list.
- 1c6c2e2: Serve `ui://` resources (MCP Apps): `toolTable` carries a tool's resource into its descriptor `_meta`, and
  `uiResourceTable`, `uiResourcesFor` and `uiResourceContents` read the manifests' `uiResources`, list the ones a caller's
  tools name, and answer a read with the bundle and its frame policy (STA-784, ADR 0348).
- 088998e: Add the hosted MCP server core: `toolTable` builds the tool table from committed manifests with inlined input schemas
  and derived annotations, `filterTools` applies one caller's permissions and the tenant's entitlements, and
  `protectedResourceMetadata` and `wwwAuthenticate` publish the endpoint as an RFC 9728 protected resource.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [62c7ae1]
- Updated dependencies [37e1aa8]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [65f5ac1]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [a1eb70f]
- Updated dependencies [150fa18]
- Updated dependencies [3ccd0ab]
- Updated dependencies [769adee]
- Updated dependencies [4135a5a]
- Updated dependencies [c927e35]
- Updated dependencies [29c2d3e]
- Updated dependencies [2787c1e]
- Updated dependencies [8d304d6]
- Updated dependencies [e344058]
- Updated dependencies [a183131]
- Updated dependencies [fbf8fa4]
- Updated dependencies [4ea8dd0]
- Updated dependencies [3a5d71d]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0
  - @stackra/runway@0.1.0

Written by Changesets on release; never edited by hand.
