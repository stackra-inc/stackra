# @stackra/stackra-mobile

## 0.39.0

### Patch Changes

- @stackra/tokens@0.39.0

## 0.38.0

### Patch Changes

- @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- 2b65015: The published mobile shell line now resolves its own files. It ships its `src`, which imports `#src/*`, but the pack
  hook dropped the `imports` map from every tarball, so the `./shell` types and the app entry could not resolve outside
  the repo. A member that ships its source now keeps the map, with each fallback array expanded into exact entries (one
  per shipped file). `exports["."]` names `src/main.ts` to match `main`, and the entry's stylesheet import has a type
  declaration. Nothing changes inside the repo or for members built to `dist`.
- @stackra/tokens@0.37.1

## 0.37.0

### Patch Changes

- 7d6999a: These members now ship expo 57.0.29, the last release below 57.0.30 (STA-1177): the native members as their `expo`
  peer, and the mobile template line as its `expo` dependency. pnpm's trust policy refused expo 57.0.30 and 57.0.31
  because their trust evidence changed, and the mobile catalog stays below 57.0.30 until that change is explained. An
  app on expo 57.0.30 sees a peer warning from the native members until it moves to 57.0.29.
- 92c12b9: Add `stackra/mobile@0`, Stackra's own mobile shell line (STA-3661): an MIT Expo and HeroUI Native app that any Stackra
  app, an outside customer's included, names in a root `runway.yaml` mobile entry (`template: stackra/mobile@0`) with no
  Figentra licence or access. It follows Runway's template-line contract (`app.json` with no app identity of its own,
  `capabilities.json` with `camera`, `location`, `notifications`, `biometrics` and `photos`, `eas.json` naming the Play
  key file the store workflow writes, and `src/products/product-modules.ts`), so `stackra build --product` and the
  store workflow build and submit it as they do `os/mobile@3`, which is unchanged. Product packages add screens from
  their `./native` entry with `register(shell)` (types from `@stackra/stackra-mobile/shell`); the shell's own words are
  English and Arabic, laid out right to left for Arabic, with every iOS permission prompt worded in Arabic too
  (`locales/ar.json`), and it runs in Expo Go.
  `@stackra/repo-checks` keeps a shell line's `capabilities.json` and an app's or line's Expo `locales/*.json` as strict
  JSON, as it does an app's `capabilities.json`.
- Updated dependencies [23f9404]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
  - @stackra/tokens@0.37.0
