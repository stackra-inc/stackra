
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/brand/banner-dark.png" />
    <img src=".github/assets/brand/banner-light.png" alt="Stackra" width="640" />
  </picture>
</p>

<h1 align="center">Stackra</h1>

<p align="center"><strong>The TypeScript framework and toolchain behind Figentra (services, packages, gen, CLI, docs).</strong></p>

<p align="center">
  <a href="https://github.com/stackra-inc/stackra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/stackra-inc/stackra/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="https://github.com/stackra-inc/stackra/releases/latest"><img alt="Release" src="https://img.shields.io/badge/release-latest-blue" /></a>
  <a href="https://github.com/stackra-inc/stackra/blob/main/LICENSE"><img alt="Licence: MIT" src="https://img.shields.io/badge/licence-MIT-green" /></a>
  <a href="https://github.com/stackra-inc/stackra#status"><img alt="Status: In progress" src="https://img.shields.io/badge/status-In%20progress-orange" /></a>
  <a href="https://docs.stackra.figentra.com"><img alt="Docs" src="https://img.shields.io/badge/docs-read-0a7bd6" /></a>
</p>

## What it is

Stackra is a TypeScript framework, shipped as the `@stackra/*` packages, plus the reference apps and services that
prove them. This repository is its monorepo, on pnpm and Turborepo.

- **A framework tier, not a product** ([ADR 0023](apps/docs/src/docs/adr/0023-stackra-is-a-framework.mdx)). Stackra
  ships packages only. The apps and services here are small reference members and test beds; they never carry a
  product feature ([ADR 0075](apps/docs/src/docs/adr/0075-stackra-ships-packages-figentra-os-ships-services.mdx)).
  Figentra OS, Figentra's private product, builds its services on the published packages.
- **Decorators-only authoring** ([ADR 0094](apps/docs/src/docs/adr/0094-decorators-only-authoring.mdx)). Modules,
  actions, endpoints and fields are decorators on plain TypeScript classes, with explicit DI tokens
  (`@stackra/container`, no `@nestjs/*` and no `reflect-metadata`;
  [ADR 0005](apps/docs/src/docs/adr/0005-di-container-and-legacy-decorators.mdx)). Input and output are Zod schemas
  ([ADR 0095](apps/docs/src/docs/adr/0095-zod-inside-field-decorators.mdx)).
- **Actions are the unit** ([ADR 0098](apps/docs/src/docs/adr/0098-actions-are-the-unit.mdx)). Behaviour is a
  decorated action with a key, typed input and output and a permission; the action pipeline supplies the typed
  caller, authorisation and idempotency, and `@AsEndpoint` makes it an HTTP endpoint.
- **Encore is generated, never hand-written**
  ([ADR 0091](apps/docs/src/docs/adr/0091-generated-encore-app-in-stackra-folder.mdx),
  [ADR 0124](apps/docs/src/docs/adr/0124-encore-is-the-generated-runtime-target.mdx)). `stackra gen` emits the
  Encore.ts application into the gitignored `.stackra/encore/`; no package or service imports `encore.dev`.
- **AI-native** ([ADR 0021](apps/docs/src/docs/adr/0021-ai-engine-and-agent-write-safety.mdx),
  [ADR 0100](apps/docs/src/docs/adr/0100-ai-model-and-ownership.mdx)). Every AI tool call is an action, under the
  same authorisation as a human caller, and a write tool needs a named human approver. The repository is built with
  AI agents too, under the rules in [`AGENTS.md`](AGENTS.md).

Packages publish only to the Stackra registry (`https://npm.stackra.figentra.com/`,
[ADR 0453](apps/docs/src/docs/adr/0453-the-stackra-registry-one-npm-compatible-store-on-cloudflare-and-our-own-licence-engine.mdx)),
never npmjs. The plan is the [roadmap](docs/internal/roadmap.mdx).

## Status

**In progress**: the `@stackra/*` packages are at 0.3.0 on the Stackra registry.

The states: **Live** (serving customers), **In progress** (being built), **Planned** (no build yet).

## Quick start

```bash
mise install    # Node, pnpm, gitleaks, sops, age, uv and Maestro, pinned in mise.toml
pnpm install    # also installs the lefthook git hooks
pnpm verify     # the full gate: what "done" means
pnpm docs       # the documentation site on http://localhost:3333
pnpm new <kind> <name>   # scaffold a member: service, package, tooling, app:console, app:mobile, app:desktop, app:docs
```

CI reads its secrets from a self-hosted secret vault over short-lived GitHub OIDC logins (a few GitHub App
credentials are still repository secrets until they move). Maintainers'
local tooling (`tools/scripts/secrets-exec.mjs`, which feeds `pnpm linear`, the bot commands and the MCP servers)
still reads a SOPS checkout at `~/.stackra/secrets` until it moves too. Secret values never live in a file in this
repository, and `pnpm verify` needs none
([ADR 0525](apps/docs/src/docs/adr/0525-secrets-sops-and-cloud-kms-replace-infisical.mdx), amendment of 2026-12-05). `pnpm doctor` checks a fresh machine and
says what is missing. Full steps: [quickstart](apps/docs/src/docs/quickstart.mdx) and
[fresh machine](docs/internal/runbooks/fresh-machine.mdx).

## Architecture at a glance

| Path                         | Holds                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `apps/`                      | `@figentra/mobile`, `@figentra/playground` and `@figentra/docs`                         |
| `templates/`                 | the shell lines: `@stackra/stackra-console` is `stackra/console@0`                      |
| `packages/<category>/<name>` | the `@stackra/<name>` libraries; `packages/tooling/` holds the config presets           |
| `services/`                  | `@figentra/service-<name>` reference services, plain TypeScript                         |
| `workers/`                   | `@figentra/worker-<name>` Cloudflare Workers (`static`, static.stackra.figentra.com)    |
| `tools/`                     | the repository scripts and the templates `pnpm new` renders                             |
| `.agents/`                   | every AI artifact (agents, rules, skills, hooks, specs, templates, models, constitution) |

Every member declares one tier tag, and dependencies flow one way
([ADR 0003](apps/docs/src/docs/adr/0003-tier-dependency-direction.mdx)):

```text
tier:config → tier:lib → tier:app
                       → tier:service      (apps and services never import each other)
```

The full repository map, the key rules, every root command and how a change moves from issue to merge are in the
[repository guide](docs/repository-guide.md); every rule and what enforces it is in [`AGENTS.md`](AGENTS.md). The
code is MIT, but the Stackra logos, marks and brand images are not and the fonts keep their SIL Open Font License:
see [`NOTICE`](NOTICE), [`TRADEMARKS.md`](TRADEMARKS.md) and
[ADR 0024](apps/docs/src/docs/adr/0024-mit-license-with-exclusions.mdx).

## Development

```bash
pnpm install
pnpm verify
```

`pnpm verify` is the full check: CI and the gate run the same command.

Every branch and pull request carries a Linear `STA-` key, and no code is written without an answered questionnaire and
a plan (a written rule; no gate enforces it).

| Step                        | Command                                        |
| --------------------------- | ---------------------------------------------- |
| Write every AI tool's files | `pnpm agents:sync` (`pnpm agents:check` in CI) |

## Docs and playground

- **Docs**: <https://docs.stackra.figentra.com>

## Release and changelog

Every change that ships carries a changeset in `.changeset/`.

Merging the version pull request that Changesets opens cuts the release.

The notes are in [Releases][releases] and in each package's `CHANGELOG.md`.

[releases]: https://github.com/stackra-inc/stackra/releases

## Security

Report a vulnerability privately, as the [security policy][security] describes.

Never report one in a public issue or pull request.

[security]: https://github.com/stackra-inc/stackra/security/policy

## Licence

Released under the MIT licence. See [LICENSE](LICENSE).

---

<p align="center"><sub>Stackra is made by Figentra Technologies L.L.C · <a href="https://figentra.com">figentra.com</a></sub></p>
