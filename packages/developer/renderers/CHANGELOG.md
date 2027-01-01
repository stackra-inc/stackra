# @stackra/renderers

## 0.39.0

### Patch Changes

- @stackra/skills@0.39.0
  - @stackra/contracts@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/skills@0.38.0

## 0.37.1

### Patch Changes

- @stackra/skills@0.37.1
  - @stackra/contracts@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [32bd94a]
  - @stackra/contracts@0.37.0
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

### Patch Changes

- Updated dependencies [16e6993]
- Updated dependencies [31613c2]
  - @stackra/skills@0.35.0
  - @stackra/contracts@0.35.0

## 0.34.0

### Patch Changes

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

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/skills@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/skills@0.33.0

## 0.32.0

### Patch Changes

- @stackra/skills@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/skills@0.31.0
  - @stackra/contracts@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/skills@0.30.0

## 0.29.0

### Patch Changes

- @stackra/skills@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/skills@0.28.0
  - @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/skills@0.27.0
  - @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/skills@0.26.0
  - @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/skills@0.25.0
  - @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/skills@0.24.0
  - @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- @stackra/skills@0.23.0
  - @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- @stackra/skills@0.22.0
  - @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/skills@0.21.0

## 0.20.0

### Patch Changes

- @stackra/skills@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/skills@0.19.0

## 0.18.1

### Patch Changes

- @stackra/skills@0.18.1
  - @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- @stackra/skills@0.18.0
  - @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- @stackra/skills@0.17.2
  - @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- @stackra/skills@0.17.1
  - @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- @stackra/skills@0.17.0
  - @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- @stackra/skills@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/skills@0.15.0
  - @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- 0b12a44: Figentra Flow's names, not the old ones (STA-2106): the preset's spec skill runs Flow's `gate ci` and `trace ci`,
  its plan template no longer says "Vellum", and its keywords list Flow's CLI. The renderers' `generator` option names
  Flow's CLI as its example. Flow's bundled `presets/stackra` gets the same text, so the copies stay byte for byte.
- @stackra/skills@0.14.4
  - @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- @stackra/skills@0.14.3
  - @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- @stackra/skills@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/skills@0.14.1
  - @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- @stackra/skills@0.14.0
  - @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- @stackra/skills@0.13.0
  - @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- @stackra/skills@0.12.0
  - @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/skills@0.11.1
  - @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- @stackra/skills@0.11.0
  - @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/skills@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2e43c48]
- Updated dependencies [cbbe4e3]
  - @stackra/contracts@0.9.0
  - @stackra/skills@0.9.0

## 0.8.0

### Patch Changes

- @stackra/skills@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/skills@0.7.1
  - @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/skills@0.7.0
  - @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/skills@0.6.1
  - @stackra/contracts@0.6.1

## 0.6.0

### Patch Changes

- @stackra/skills@0.6.0
  - @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/skills@0.5.1
  - @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- @stackra/skills@0.5.0
  - @stackra/contracts@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [1ba7227]
- Updated dependencies [9c8d108]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [aa21e6b]
  - @stackra/skills@0.4.0
  - @stackra/contracts@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/contracts@0.3.0
  - @stackra/skills@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/skills@0.2.0

## 0.1.0

### Minor Changes

- 2787c1e: Add `@stackra/renderers`, the renderer layer shared by Stackra and Vellum (ADR 0286): `renderAssistant(assistant,
  documents, options?)` writes the neutral agent documents of `@stackra/skills` into the layout of Claude Code, OpenCode,
  Kiro, Cursor or one `AGENTS.md`, as pure, path-sorted files with a provenance comment, and lists every document an
  assistant has no form for with the reason; `Assistant` names the five layouts, and `RenderInputError` refuses an
  unknown assistant, two documents on one path, or a sub-agent tool Kiro does not map.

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
- Updated dependencies [6a03936]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [2787c1e]
- Updated dependencies [55e2558]
- Updated dependencies [49c7944]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
  - @stackra/contracts@0.1.0
  - @stackra/skills@0.1.0

Written by Changesets on release; never edited by hand.
