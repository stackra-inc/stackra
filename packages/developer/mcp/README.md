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

`serveLocalMcp` speaks MCP over stdio (newline-delimited JSON-RPC 2.0) and offers:

| Tool              | Does                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------- |
| `manifest`        | reads the committed `stackra.manifest.json` files, by member and section               |
| `refusal_explain` | explains a gen refusal code from the published catalogue, or lists every code (no run) |
| `new`             | `stackra new <kind> <name> [flags]`                                                    |
| `gen`             | `stackra gen` (`--check` with `check: true`)                                           |
| `validate`        | `stackra validate`                                                                     |
| `verify`          | `stackra verify`                                                                       |
| `generate_module` | a module folder and its README in a service, then gen over the service                 |
| `generate_model`  | a model and its create-table migration, then gen                                       |
| `generate_action` | an action, its input and output shapes and the permissions class when missing, then gen |
| `generate_query`  | a query, its shapes and the permissions class when missing, then gen                   |
| `runtime_*`       | every tool of the engine's local tools server, proxied                                 |

A proxied tool is listed as `runtime_<name>` and forwarded to the engine's tools server as `<name>`; no other prefix
is accepted. Every command tool runs through the `run` option, so a write passes the CLI's own commands and gates; the
CLI passes its command core, and the default spawns `stackra`. `refusal_explain` runs nothing: it answers offline from
gen's published refusal catalogue (STA-3294), which the CLI passes in as the `refusals` option (the rows of
`@stackra/gen/refusals.json`); without that option it says the catalogue is not loaded.

The four generators are `runGenerator`, exported here and shared with `stackra make` (STA-3294 question 7). Each takes
a checked input (`GENERATOR_INPUTS`: the service `member`, the `module` folder, the name in the casing gen expects, a
model's `prefix`, `tenancy` and `fields`, an action's or query's `key` and input `fields`, `createModule` and `dryRun`),
writes only inside `services/<member>`, never through a symbolic link and never over an existing file, and then runs gen
over the member and answers its exit code, output and each code it printed explained from the catalogue. A model is
tenant-owned unless `tenancy: false`; when the member lacks `@stackra/tenancy`, the plan adds it to the member's
`package.json` (the one file a generator updates). A missing module is created only with `createModule`. `dryRun`
answers the plan with a diff per file and writes nothing. A refusal (`invalid_input`, `member_unknown`,
`not_a_service`, `member_unreadable`, `module_unknown`, `file_exists`, `file_changed`, `path_escape`,
`permission_missing`, `table_name_unavailable`, `plan_failed`, `write_failed`) is a tool result marked as an error,
with the result as its structured content. Every refusal but `write_failed` is decided before the first write; a write
is all or nothing (temporary siblings, then links into place), so `write_failed` removes what the call made. Calls on
one member run one at a time. The host passes gen's
`tableName` (the model's migration names the table gen derives) and a `gen` runner; the CLI passes both, and without a
runner gen is spawned in the member folder.

```ts
import { refusalDocument, tableName } from "@stackra/gen";
import { generatorText, runGenerator } from "@stackra/mcp/node";

const result = await runGenerator(
  "model",
  { member: "example", module: "notes", name: "Note", prefix: "not", fields: [{ name: "title", type: "string" }] },
  { tableName, refusals: refusalDocument().refusals },
);
process.stdout.write(generatorText(result));
```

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
| `stackra://refusals`          | an index of gen's refusal codes (code, summary), compact JSON; listed with `refusals` only   |
| `stackra://refusals/<code>`   | one gen refusal code: summary, cause, fix, docs link, phase and severity                     |
| `stackra://rules/<name>`      | one rule of `@stackra/skills`                                                                |
| `stackra://skills/<name>`     | one skill of `@stackra/skills`                                                               |

`resources/templates/list` names the four per-item URIs. A URI it does not serve answers `-32002` (resource not
found). Manifests are read on every request, so they follow `stackra gen`; the skill set is loaded on the first resource
or prompt request (the `skills` option replaces it).

And prompts, recipes over the same tools that each end with `stackra gen`, `stackra gen --check` and the tests (through
a `test` tool when the server has one, otherwise `verify`):

| Prompt            | Arguments                                | Recipe                                                                                                                    |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `add-feature`     | `feature` (required), `member`           | read the guidelines and skills, find the member (its manifest attached) or create one with `new`, write actions and tests |
| `fix-gen-drift`   | `output`                                 | run or quote the check, regenerate a stale file, fix the source a refusal names, keep identities stable                   |
| `explain-refusal` | `code` (required, snake_case), `message` | gen's catalogue entry for a gen code, the members whose manifests declare it (`backend-errors` attached), the fix, a test |

Both are layer 1 (ADR 0282 decision 6): the open documents and the committed manifests as written, and the open
commands. Layer-2 playbooks stay with the hosted server (decision 7).

```ts
import { serveLocalMcp } from "@stackra/mcp/node";

await serveLocalMcp({ version: CLI_VERSION, run: (args) => commands.run(args) });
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
