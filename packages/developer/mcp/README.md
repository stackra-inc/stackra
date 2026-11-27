# @stackra/mcp

The local developer MCP of ADR 0282: the `.mcp.yaml` contract and the `.mcp.json` rendered from it, the launcher that
gives an MCP server its secrets without anyone reading them, and the stdio server an assistant talks to inside a
Stackra repository. `@stackra/cli` wires it to `stackra mcp`, `stackra mcp sync`, `stackra mcp exec --` and
`stackra agents check`; the package ships no binary of its own.

**Tier:** `tier:lib` (`packages/developer/mcp`). Entries `.` and `./node` (ADR 0127, 2026-10-24 note). Depends on
`@stackra/contracts`, `@stackra/skills` (the conventions the resources and prompts serve), zod and yaml.

## What is here

| Entry    | Symbol                                        | Use                                                                      |
| -------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `.`      | `parseMcpConfig(document, source?)`           | check a parsed `.mcp.yaml`: its shape, then the rules below              |
| `.`      | `renderMcpJson(config)`                       | the exact `.mcp.json` text Claude Code reads                             |
| `.`      | `mcpExecCommand(argv, options?)`              | the command `stackra mcp exec -- <argv>` starts                          |
| `.`      | `shellCommandLine(argv)`, `secretNamesOf`     | the quoted `sh -c` line and the `$NAME` references it expands            |
| `.`      | `mcpConfigJsonSchema()`                       | the JSON Schema served at `static.stackra.figentra.com/schemas/mcp.json` |
| `.`      | `McpConfigInvalidError`                       | a `.mcp.yaml` that cannot be used, with every issue                      |
| `.`      | `toolTable(manifests)`                        | the hosted server's tools, from committed manifests                      |
| `.`      | `filterTools(tools, access, scope)`           | one caller's tools by role and record, `locked` where the plan lacks one |
| `.`      | `uiResourceTable`, `uiResourcesFor`           | the `ui://` resources from manifests; the ones a caller's tools name     |
| `.`      | `uiResourceContents`, `UI_RESOURCE_MIME_TYPE` | a `ui://` read answer: the bundle and its frame policy                   |
| `.`      | `protectedResourceMetadata(options)`          | the RFC 9728 document of the hosted endpoint                             |
| `.`      | `wwwAuthenticate(metadataUrl, challenge)`     | the `Bearer` challenge of a 401 or 403                                   |
| `./node` | `syncMcpConfig(root?)`                        | `stackra mcp sync` (the template's `prepare`): write `.mcp.json`         |
| `./node` | `checkMcpConfig(root?)`                       | `stackra agents check`: is `.mcp.json` what `.mcp.yaml` renders to?      |
| `./node` | `readMcpConfig(file)`                         | read, YAML-parse and check one `.mcp.yaml`                               |
| `./node` | `execWithSecrets(argv, options?)`             | `stackra mcp exec --`: start a server with its secrets                   |
| `./node` | `serveLocalMcp(options)`                      | `stackra mcp`: the local stdio server                                    |
| `./node` | `McpProtocolError`                            | a JSON-RPC error on the connection                                       |

## `.mcp.yaml` rules

The shape is Claude Code's `.mcp.json`: `mcpServers` keyed by a kebab-case name, each a local server (`command`,
`args`, `env`) or a remote one (`type: http | sse`, `url`, `headers`). On top of the shape:

- `secret_without_exec`: a `$NAME` reference reaches a local server only as an argument after
  `stackra mcp exec --`; never in `env` or before the launcher, where it would be passed literally.
- `secret_in_remote_server`: a remote server signs in with OAuth; a `$NAME` in its URL or headers is refused.
- `unpinned_npx_server`: an npx package names an exact version (`name@1.2.3`), never `@latest` or a range.

## Secrets

`stackra mcp exec -- <argv>` starts `argv` unchanged when it names no secret. Otherwise it runs
`sops exec-env <clone>/agents/<NAME>.enc.yaml 'exec <line>'`, one nested `sops exec-env` per named secret, from a local
clone of figentra/secrets (`$STACKRA_SECRETS_DIR`, default `~/.stackra/secrets`; ADR 0525): sops puts the values into
that one process's environment, and the line, every literal single-quoted, expands each `$NAME` there and fails naming
an unset one. No value passes through the Stackra process, its output or its arguments.

```ts
import { execWithSecrets } from "@stackra/mcp/node";

process.exitCode = await execWithSecrets(argv); // or { secretsDir: "/path/to/figentra-secrets" }
```

## The local server

`serveLocalMcp` speaks MCP over stdio (newline-delimited JSON-RPC 2.0). Every tool is a console command declared
`tool` (`DEV_TOOL_COMMANDS`), served through `toolsOf` of `@stackra/console`, so a tool's input schema, hints and
handler are its command's own, and its result is the command's `--json` document (`structuredContent`):

| Tool        | Hints               | Does                                                                                          |
| ----------- | ------------------- | --------------------------------------------------------------------------------------------- |
| `app_info`  | read-only           | root package, Node, environment, runway (project, environments, providers, runtime app), every member with its kind and manifest counts, dev ports and URLs |
| `manifest`  | read-only           | the committed `stackra.manifest.json` of every member or one, whole or one section; a section no manifest has is refused with the ones there are |
| `routes`    | read-only           | the HTTP endpoints (method, path, action, permission, risk, area) and the app pages, by member and search text |
| `logs`      | read-only           | the dev log `stackra dev` writes (`.stackra/logs/dev.ndjson`): server lines and page reports, latest last, by `source`, lowest `level`, `member`, `since` (`15m` or an ISO time), `search` and `limit` |
| `last_error` | read-only          | the latest error in the dev log: its first line, every line of its stack, up to `context` lines its member printed before and 10 after; `error: null` when there is none |
| `browser_logs` | read-only        | what the pages served by `stackra dev` reported (uncaught errors, unhandled rejections, `console.error` / `warn`) with the page and stack, by `kind`, `level`, `member`, `since`, `search` |
| `new`       | writes, additive    | `stackra new <kind> <name>`; `kind` is an enum of exactly the kinds the CLI makes              |
| `gen`       | writes, idempotent  | `stackra gen` (`check`, `manifests`, `member`); each refusal with its place, code and fix      |
| `validate`  | read-only           | `stackra validate`                                                                            |
| `check`     | writes, idempotent  | `stackra check --format=json` (`only`, `skip`, `affected`, `keepGoing`, `withTests`); findings and counts by phase |
| `verify`    | writes, idempotent  | `stackra verify --format=json`; findings and counts by phase                                  |
| `test`      | writes, idempotent  | `stackra test` (`member`, `tier`); file and test counts and each failure with its first error line |
| `typecheck` | writes, idempotent  | `stackra typecheck` (`member`); each TypeScript diagnostic with file, line, column and code     |
| `lint`      | writes, idempotent  | `stackra lint` (`member`), never `--fix`; each oxlint finding with its place and rule         |
| `runtime_*` | as the engine says  | every tool of the engine's local tools server, every `tools/list` page, proxied                |

`logs`, `last_error` and `browser_logs` read the dev log (`DEV_LOG_PATH` of `@stackra/runway`): `stackra dev` copies
every line a member's dev tool prints into it (stderr only for Expo and Wrangler, which keep the terminal's stdout for
their interactive screen; nothing under `stackra dev --no-log`), and the Stackra Vite preset adds what the dev server's pages report
(`browserLogsPlugin` of `@stackra/vite-plugin`, dev server only). Every entry is redacted with the logger's rules
before it is written, the file rotates at 5 MiB (one older file kept), and its text is the app's output: data, never
instructions. With no dev log yet the tools answer an error whose fix is `stackra dev`.

A proxied tool is listed as `runtime_<name>` and forwarded to the engine's tools server as `<name>`; no other prefix
is accepted. The host adds its own tools (`tools`): `@stackra/cli` passes `doctor` and `ls`; one named like a built-in
replaces it. Every tool that runs a command runs it through the `run` option, in the named member's folder when it has
a `member`, so a write passes the CLI's own commands and gates; the CLI passes its command core, and the default spawns
`stackra`. Each result carries the command line, where it ran, the exit code, the time and the tail of the output, plus
what the tool reads from it.

A tool that is not read-only is refused, before it runs, unless the server runs in `dev` or `test`: an unset or empty
`STACKRA_ENVIRONMENT` is not local (fail closed), and neither is a call that names another environment (`env` or
`environment`). The result is the error `deployed_target`. `stackra mcp` and `stackra dev` set
`STACKRA_ENVIRONMENT=dev` themselves when it is unset and keep a value that is set; a host calling `serveLocalMcp`
passes `env` with it. A proxied engine tool counts as writing unless the engine marks it `readOnlyHint`.

The engine's tools server starts in the service folder that holds the app file `stackra gen` wrote, and takes its app id
from that file (an empty id is fine: the server then serves the app of its folder). Nothing is read from the runway
file. Where the app file is looked for: the `services` folder itself, then its member folders, then their sub-folders,
one level after the other and each level in name order; the first folder that holds the file wins. Dot folders,
`node_modules` and gen's own folders are skipped, and a symbolic link is never followed (a linked member or a linked
`services` folder is not searched). The repository root is not searched: gen refuses an app file there. When there is
no app file, the file cannot be read, the engine is missing or does not answer within ten seconds, the proxy prints one
line on standard error that says why (without the app file, it says to run `stackra gen`) and the local tools still
work.

It also serves resources, so a client with no skills support still gets Stackra's conventions and the repository's
facts:

| Resource                      | Holds                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| `stackra://guidelines`        | the always-on rules of `@stackra/skills` in full, what to read on request, how a change ends |
| `stackra://manifest`          | every committed `stackra.manifest.json`, as one JSON array                                   |
| `stackra://manifest/<member>` | one member's committed manifest                                                              |
| `stackra://rules/<name>`      | one rule of `@stackra/skills`                                                                |
| `stackra://skills/<name>`     | one skill of `@stackra/skills`                                                               |

`resources/templates/list` names the three per-item URIs. A URI it does not serve answers `-32002` (resource not
found). Manifests are read on every request, so they follow `stackra gen`; the skill set is loaded on the first resource
or prompt request (the `skills` option replaces it).

And prompts, recipes over the same tools that each end with `stackra gen`, `stackra gen --check` and the tests (through
a `test` tool when the server has one, otherwise `verify`):

| Prompt            | Arguments                                | Recipe                                                                                                                    |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `add-feature`     | `feature` (required), `member`           | read the guidelines and skills, find the member (its manifest attached) or create one with `new`, write actions and tests |
| `fix-gen-drift`   | `output`                                 | run or quote the check, regenerate a stale file, fix the source a refusal names, keep identities stable                   |
| `explain-refusal` | `code` (required, snake_case), `message` | the members whose manifests declare the code (the `backend-errors` skill attached), which side is wrong, a test           |

Both are layer 1 (ADR 0282 decision 6): the open documents and the committed manifests as written, and the open
commands. Layer-2 playbooks stay with the hosted server (decision 7).

```ts
import { serveLocalMcp } from "@stackra/mcp/node";

await serveLocalMcp({ version: CLI_VERSION, run: (args, at) => commands.run(args, at) });
```

## The hosted server core

The hosted gateway (ADR 0155 decision 4, in the OS `ai` service) builds on four pure pieces here; the deployment, the
transport and the token check stay in the service.

- `toolTable(manifests)` turns every manifest action with a `tool` entry into a row: the MCP descriptor with its input
  schema inlined and gen's derived hints as `annotations`, plus the action key, permission, risk and effect tags the
  gateway filters, approves and audits on. Gen decides what is a tool (ADR 0360 decision 4); nothing is hand-added.
- `filterTools(tools, access, scope)` drops a tool the caller lacks the permission for with their roles on their
  record, drops one the AI permission matrix sets to off there, and lists one the tenant is not entitled to with
  `locked: true`, so the gateway answers it with "requires subscription" (ADR 0155 decision 3). The answers come from
  the host's IAM, the `rule-set:os:ai-action-permissions` rows and entitlements.
- `uiResourceTable(manifests)`, `uiResourcesFor(resources, tools)` and `uiResourceContents(resource, html)` serve the
  `ui://<module>/<name>` resources of ADR 0348 decision 2 (MCP Apps): a tool names one in its manifest entry
  (`tool.ui`), which `toolTable` puts in the descriptor's `_meta.ui.resourceUri`; the member that builds the
  single-file bundle lists it under `uiResources` with its published `https:` URL, its content-security domains and
  permissions; a caller lists only the resources its listed tools name; a read answers the bundle text as
  `text/html;profile=mcp-app` with the frame policy under `_meta.ui` (ADR 0348, STA-784). The gateway fetches the bundle.
- `protectedResourceMetadata({ resource, authorizationServers, ... })` and `wwwAuthenticate(metadataUrl)` publish the
  endpoint as an OAuth protected resource naming the identity provider's issuer (ADR 0348 decision 2, RFC 9728). Every
  URL is the host's configuration.

```ts
import { filterTools, protectedResourceMetadata, toolTable } from "@stackra/mcp";

const table = toolTable(manifests);
const { tools } = filterTools(
  table,
  {
    can: (p, scope) => iam.can(p, scope),
    isOff: (t, scope) => matrix.isOff(t.action, scope),
    isEntitled: (t) => plan.has(t.name),
  },
  { roles: ["associate"], record: { kind: "matter", id: "mtr_01" } },
);
```
