# @stackra/stackra-console

## 0.39.0

### Patch Changes

- @stackra/clients@0.39.0
  - @stackra/tokens@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/experience@0.39.0
  - @stackra/navigation@0.39.0
  - @stackra/panel@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/query@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
  - @stackra/ui@0.38.0
  - @stackra/experience@0.38.0
  - @stackra/panel@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/navigation@0.38.0
  - @stackra/clients@0.38.0
  - @stackra/query@0.38.0
  - @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- @stackra/clients@0.37.1
  - @stackra/tokens@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/experience@0.37.1
  - @stackra/navigation@0.37.1
  - @stackra/panel@0.37.1
  - @stackra/i18n@0.37.1
  - @stackra/query@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [23f9404]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
  - @stackra/ui@0.37.0
  - @stackra/tokens@0.37.0
  - @stackra/panel@0.37.0
  - @stackra/query@0.37.0
  - @stackra/clients@0.37.0
  - @stackra/experience@0.37.0
  - @stackra/navigation@0.37.0
  - @stackra/i18n@0.37.0

## 0.36.1

### Patch Changes

- @stackra/clients@0.36.1
  - @stackra/tokens@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/experience@0.36.1
  - @stackra/navigation@0.36.1
  - @stackra/panel@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/query@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [cb6eb77]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
  - @stackra/panel@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/clients@0.36.0
  - @stackra/navigation@0.36.0
  - @stackra/tokens@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/query@0.36.0
  - @stackra/experience@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [6b90f5f]
- Updated dependencies [06b5fea]
- Updated dependencies [d614b4b]
- Updated dependencies [1f9406f]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
  - @stackra/clients@0.35.0
  - @stackra/panel@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/query@0.35.0
  - @stackra/tokens@0.35.0
  - @stackra/navigation@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/experience@0.35.0

## 0.34.0

### Minor Changes

- ba14c68: New package: the console shell line `stackra/console@0` (A50, ADR 0436, 0441 and 0481 as amended on 2026-12-04, ADR
  0515). It is the web console an app turns on with one root runway surface (`surfaces.console.shell:
  stackra/console@0`) and never holds: the shell page, the startup record loader (inline record, `./startup.json`
  beside a static site, or a local fallback), the console and portal presets, the bundle loader that collects routes,
  navigation entries and a sign-in slot from the app's bundles, the layout with its navigation, and the development
  one-time code exchange (loopback hosts only). Its build writes `dist/shell.json` and `dist/import-map.json`, which
  Runway checks out by the exact version of the app's `@stackra/runway`. Free components only: a test fails on any
  import of a paid UI library. Ported from the generic files of Figentra OS's console at `b342faa2` (MIT house header,
  `ORIGIN.md` names the source). The hello-world `apps/console` member (`@figentra/console`, private) is removed; `pnpm
  console` now runs this line.

### Patch Changes

- c30e142: React Router moves to 7.18.5, past GHSA-2rq8-3rm6-2w8f (server-render denial of service through route-manifest path
  expansion) and GHSA-qhgm-jj2j-75wj (prototype pollution in its turbo-stream decoder). `@stackra/panel` raises its
  `react-router` peer to 7.18.5, so an app on 7.18.4 must move up: a minor. The `stackra/console` shell depends on
  `react-router` 7.18.5 and `@stackra/vite-plugin` on `@react-router/dev` 7.18.5: patches, as only a dependency version
  changed. The `^7.18.4` peer of `@stackra/app` and `@stackra/navigation` already allows the fix.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [ee066a8]
- Updated dependencies [c30e142]
- Updated dependencies [3b2742a]
- Updated dependencies [a58031a]
- Updated dependencies [dcd828c]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/panel@0.34.0
  - @stackra/tokens@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/clients@0.34.0
  - @stackra/experience@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/navigation@0.34.0
  - @stackra/query@0.34.0

Written by Changesets on release; never edited by hand.
