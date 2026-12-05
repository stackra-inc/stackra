# AGENTS — @stackra/mcp

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/mcp: where code goes, the package rules (secrets, the CLI's gates, layer 1 only,
         the refusal catalogue as passed in, the hosted core) and the rules that fail the build.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0282; ADR 0525; STA-2919; STA-3294 question 8.
-->

The local developer MCP (ADR 0282). Member at `packages/developer/mcp` (`tier:lib`), in the programming model v3.1
shape (ADR 0294, 0305). Entries `.` and `./node` (ADR 0127, 2026-10-24 note).

## Where code goes

| You are writing…                                  | It goes in…                                 |
| ------------------------------------------------- | ------------------------------------------- |
| `.mcp.yaml` parsing, rendering, command building  | `src/core/functions/<name>.function.ts`     |
| Anything that reads files, spawns or speaks stdio | `src/node/functions/`                       |
| Errors, constants, types                          | `src/<entry>/{errors,constants,types}/`     |
| A test                                            | `__tests__/<name>.<kind>.test.ts` beside it |

## This package

- `.` stays bundle-safe: no `node:*` import outside `src/node/`.
- A secret value never passes through this process: `execWithSecrets` hands `$NAME` references to
  `sops exec-env <file> 'exec …'` (one per secret, ADR 0525) and never reads, prints or puts a value on argv. Never add a flag that takes a value.
- Every write tool of the local server goes through the CLI's `run`, so the CLI's gates apply.
- The local resources and prompts (STA-2919) are layer 1 only: they serve `@stackra/skills` documents and the
  committed manifests as written, and recipes that name only tools the server lists. Fix playbooks and other layer-2
  know-how belong to the hosted server (ADR 0282 decisions 6 and 7), never here.
- `refusal_explain` and the `stackra://refusals` resources serve gen's published refusal catalogue (STA-3294) as
  written: `@stackra/cli` passes the rows in (`ServeLocalMcpOptions.refusals`, shaped like gen's `RefusalRow`), so this
  package never depends on the compiler. It is layer 1, the same text as `@stackra/gen/refusals.json` and the docs page;
  read-only and offline.
- The hosted server core (`toolTable`, `filterTools`, `protectedResourceMetadata`, `wwwAuthenticate`) is pure and
  lives in `.`. It reads committed manifests only, never adds or annotates a tool by hand, and takes every URL,
  permission and entitlement answer from the host; the deployment itself is the OS `ai` service.
- `.mcp.yaml` rules carry snake_case codes (`secret_without_exec`, `secret_in_remote_server`, `unpinned_npx_server`).

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.

## PII

None. The package handles MCP server definitions and secret names only; it never sees a secret value.
