# @stackra/skills

## 0.39.0

### Patch Changes

- @stackra/contracts@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0

## 0.37.1

### Patch Changes

- @stackra/contracts@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [32bd94a]
  - @stackra/contracts@0.37.0

## 0.36.1

### Patch Changes

- @stackra/contracts@0.36.1

## 0.36.0

### Patch Changes

- @stackra/contracts@0.36.0

## 0.35.0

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
- Updated dependencies [31613c2]
  - @stackra/contracts@0.35.0

## 0.34.0

### Minor Changes

- 2f1e2c2: Breaking for anyone who names the skill: `backend-gen-and-encore-target` is renamed `backend-gen-and-runtime-target`.
  Update any reference to the old name (an assistant's skill list, a `stackra://skills/` URI, a document that links it);
  the old name is no longer shipped. The shipped rules and skills now say "the runtime" or "the generated app" where they
  named the engine underneath, with the same technical meaning: authors never write the runtime's own imports, app file or
  service files in a member, and `stackra gen` writes them into the gitignored `.stackra/` folder. A loader test keeps
  the engine's name out of every shipped document.

### Patch Changes

- ba14c68: The `frontend-resource-console` skill's check runs the tests of the package with the `./console` export: an app holds
  no console member any more (A50, ADR 0515), so it no longer names `@figentra/console`.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/contracts@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0

## 0.32.0

### Patch Changes

- @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/contracts@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0

## 0.29.0

### Patch Changes

- @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0

## 0.20.0

### Patch Changes

- @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0

## 0.18.1

### Patch Changes

- @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0

## 0.9.0

### Minor Changes

- cbbe4e3: Add the `docs` registry kind (STA-1920, ADR 0514 decision 10). `StackraKind.Docs` is a product's content-only docs
  package, `@figentra/<product>-docs`: MDX pages and their Fumadocs `meta.json` in `content/`, plus assets, with no code.
  `STACKRA_MANIFEST_SCHEMA` accepts `{ "kind": "docs" }` with nothing more. `pnpm validate` places a docs package at the
  repository's `docs/`, asks for no tier, turbo.jsonc or tsconfig, requires `content/`, and treats it as UNLICENSED like
  an app. `stackra add` never installs one: the docs hub depends on it.

### Patch Changes

- Updated dependencies [2e43c48]
  - @stackra/contracts@0.9.0

## 0.8.0

### Patch Changes

- @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/contracts@0.6.1

## 0.6.0

### Patch Changes

- @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- @stackra/contracts@0.5.0

## 0.4.0

### Minor Changes

- 1ba7227: `connectors` is a package category: one provider's Integration and Connection classes per package, `packages/connectors/<provider>`, tier lib. `CATEGORIES`, `StackraCategory`, the scaffold and the manifest schema accept it.
- aa21e6b: Gen reads a consumed service from a sibling folder or from a dependency whose `package.json` has `stackra.kind`
  `contract` (a producer's published `stackra.manifest.json`, OpenAPI and lang, no source) and whose manifest `member` is
  the service, never by matching a dependency's member name, which could pick a package's manifest for a service of the
  same name. A contract package is never hosted. Its client and lang are generated; a listener of its events is refused
  with `client_event_remote_transport` until the event-transport ADR. `StackraKind` gains `contract` (a new kind, so
  skills is minor); `stackra add` does not offer it; repo-checks asks a contract package only for its kind and manifest.

### Patch Changes

- ff56870: The container's missing-binding error now ends with a hint to run `stackra gen` first when a test hits it (gen's setup
  registers the member's wiring). The bundled rule and skills no longer say the v3 packages "do not ship yet", and the
  migrations skill says to write migrations by hand until `stackra db diff` exists (STA-1808).
- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
  - @stackra/contracts@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/contracts@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0

## 0.1.0

### Minor Changes

- 6a03936: Member metadata for people and agents (ADR 0453 decision 11, amendment of 2026-10-27, STA-1072). `@stackra/skills`
  adds the `package` kind's `tier`, `category`, `runtimes` and `summary` to `StackraManifest` and
  `STACKRA_MANIFEST_SCHEMA`, with the vocabularies `StackraTier`, `StackraCategory` and `StackraRuntime`.
  `@stackra/repo-checks` adds `checkMemberMetadata` (keywords, repository, homepage, bugs, author, engines, the `stackra`
  field against the folder and its turbo tags), `npmMetadataFor`, `turboTagsFor` and `MEMBER_METADATA`, run by the
  `structure` phase in the Stackra repository. `stackra new` writes the field, the tags and `--summary`.
- 2787c1e: Add `@stackra/skills`, the agent-neutral source of Stackra's open conventions (ADR 0282, 0286): the neutral format
  for skills, rules, sub-agents, commands and hooks as Markdown with strict frontmatter, names derived from the path;
  `parseAgentDocument`, `AgentDocumentKind`, `HookEvent` and `AgentDocumentInvalidError` in `.`; `loadSkillSet` in
  `./node`, which reads the shipped `assets/` set (the naming, boundary, HTTP, versions, tenancy, service and
  not-built-yet rules and the v3 authoring skills) or any other root, in a stable order.
- 55e2558: Add the `./contracts` entry for Stackra registry items (ADR 0453 decision 11, STA-1336): `StackraKind` (`package`,
  `skill`, `agent`, `mcp`, `plugin`), `StackraManifest` (the `stackra` field), `CatalogueItem` and `CataloguePage` (the
  catalogue API), `ItemsLock` and `ItemsLockEntry` (`stackra-items.lock.yaml`), their zod 4 schemas and
  `ITEM_PACKAGE_NAME_PATTERN` (`@<scope>/<kind>-<name>`).
- 49c7944: Breaking rename for unique public names (STA-1383): the `stackra` field type of a registry item's `package.json` in
  `@stackra/skills/contracts` is `StackraPackageField`, so `StackraManifest` is only `@stackra/contracts`' type of a
  member's committed `stackra.manifest.json`. `STACKRA_MANIFEST_SCHEMA` keeps its name.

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
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0

Written by Changesets on release; never edited by hand.
