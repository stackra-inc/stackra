# `tools/`

Repository tooling that is not a workspace member: it has no `package.json`, no tier and is never published.

| Path                    | Holds                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------- |
| [`scripts/`](scripts)   | the Node scripts behind the root `pnpm` commands, with their tests in `__tests__/` |
| [`scaffold/`](scaffold) | the member templates `pnpm new <kind> <name>` renders                              |
| [`schemas/`](schemas)   | JSON Schemas (draft 2020-12) for Stackra's own config files: runway, lock, MCP     |
| [`security/`](security) | the Semgrep rules, their fixtures and baseline, and the ZAP policy and targets     |

## Rules

- Scripts are plain Node 24 `.mjs` (ESM), mostly dependency-free so they run before `pnpm install`; relative imports
  keep their `.mjs` extension ([ADR 0006](../apps/docs/src/docs/adr/0006-naming-exports-and-imports.mdx)).
- Each script opens with a docblock that states its purpose, inputs and secrets handling.
- A script that needs a token reads it from the environment, injected by `tools/scripts/secrets-exec.mjs` (the
  `agents` scope of figentra/secrets, decrypted by sops in memory); it never reads a file or prints a secret.
- Tests sit in `scripts/__tests__/` and run with `node --test` in `pnpm validate`.
- Schemas are the source of truth for runway (root, app, service), `stackra.lock.yaml`, `.mcp.yaml` and
  `.github/branch-protection.json`. Each keeps its `https://static.stackra.figentra.com/schemas/` `$id` (published
  releases carry it, and both hosts serve the same paths); a new schema names `https://static.figentra.com/schemas/`
  (ADR 0284, STA-3828), and editor links name it too. `.vscode/settings.json` maps them by relative path, and
  stackra-template carries a copy in its `schemas/` folder.
