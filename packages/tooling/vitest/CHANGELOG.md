# @stackra/vitest-config

## 0.34.0

### Minor Changes

- 9636a29: A member's `vitest.config.ts` now loads before `stackra gen` has run. The new `@stackra/vitest-config/generated` entry
  exports `loadGeneratedConfig(url)`: it returns gen's `.stackra/vitest.config.ts` when it exists, and otherwise the
  decorators preset rooted at the member with the unit tier and no generated setup, with one warning that names
  `pnpm gen`. Every authored member config in this repository uses it instead of a static
  `import generated from "./.stackra/vitest.config"`, which failed on a fresh clone and in the VS Code Vitest extension.
  
  `stackra gen` keeps an authored root `vitest.config.ts` written this way, and its `shim_authored` refusal for Vitest
  now names `loadGeneratedConfig` in its fix.

### Patch Changes

- 49900b1: The contract test tier of ADR 0182 (STA-2837). `@stackra/vitest-config/contract` exports `contractTier` and
  `CONTRACT_TESTS`, and the service and library presets leave `CONTRACT_TESTS` out of their unit, react and native
  projects; gen writes `.stackra/vitest.contract.config.ts` for a member with a `.contract.test.ts`, and
  `stackra test --tier contract` runs it (`turbo run test:contract` at the root). `stackra contract [--base <ref>]` runs
  `oasdiff breaking` on every member's OpenAPI projection (a deleted member's every operation is a break) of its `stackra.manifest.json` against the merge base with
  `origin/main`, inlining mounted packages' shapes, and fails on each error-level break that
  `tools/contract/accepted-breaks.yaml` does not excuse. Install the binary with `mise install github:oasdiff/oasdiff@1.40.0`.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.

## 0.33.1

No changes in this release.

## 0.33.0

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.4

No changes in this release.

## 0.14.3

No changes in this release.

## 0.14.2

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.1

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.1

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

### Minor Changes

- e070131: The base preset now sets `pool: "forks"`, `maxWorkers` at half the CPUs (override with `STACKRA_TEST_MAX_WORKERS`), `testTimeout` 30 s and `hookTimeout` 60 s, so PGlite-backed service tests stop timing out at 5 s on a busy machine (STA-1685).

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.

## 0.2.0

### Minor Changes

- 1a9259b: The integration tier runs (STA-1570). `@stackra/vitest-config/int` adds `intTier(config)` and `INT_TESTS`
  (`src/**/__tests__/**/*.int.test.{ts,tsx}` and gen's `.stackra/tests/**/*.int.test.ts`); `servicePreset`'s `int`
  project uses the same globs. The members with `.int.test.ts` files gain `vitest.int.config.ts` and a `test:int` script,
  which the new turbo task `test:int` and the Quality Gate run on a Testcontainers Postgres.

## 0.1.0

### Minor Changes

- e344058: Add the role presets `appPreset`, `libraryPreset`, `mobilePreset`, `servicePreset` and `toolingPreset` that generated
  `.stackra/vitest.config.ts` files import, and point `.` at the index that exports them with `stackraVitest`.
  `./preset`, `./preset-decorators`, `./preset-react` and `./coverage` stay.

### Patch Changes

- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- 4bf756f: Preset sources move into each package's `src/`. The public export specifiers are unchanged
  (`@stackra/typescript-config/node`, `@stackra/vitest-config/coverage`, …). An oxlint consumer that extends a preset by
  file path now points at `@stackra/oxlint-config/src/<preset>.jsonc`.
- 6817794: The vitest, tsdown and commitlint presets now ship built JavaScript with `.d.ts` types in `dist`, so a project that
  installs them can load them: Node strips no types under `node_modules`. The export specifiers are unchanged
  (`@stackra/vitest-config/preset`, `@stackra/tsdown-config`, …); inside this repository they still read `src` through
  the `@stackra/source` condition.

Written by Changesets on release; never edited by hand.
