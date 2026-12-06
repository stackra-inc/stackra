# @stackra/stackra-console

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
- Updated dependencies [ee066a8]
- Updated dependencies [c30e142]
- Updated dependencies [a58031a]
- Updated dependencies [dcd828c]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
  - @stackra/panel@0.34.0
  - @stackra/tokens@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/experience@0.34.0
  - @stackra/clients@0.34.0
  - @stackra/navigation@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/query@0.34.0

Written by Changesets on release; never edited by hand.
