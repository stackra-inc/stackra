---
"@stackra/stackra-console": minor
---

New package: the console shell line `stackra/console@0` (A50, ADR 0436, 0441 and 0481 as amended on 2026-12-04, ADR
0515). It is the web console an app turns on with one root runway surface (`surfaces.console.shell:
stackra/console@0`) and never holds: the shell page, the startup record loader (inline record, `./startup.json`
beside a static site, or a local fallback), the console and portal presets, the bundle loader that collects routes,
navigation entries and a sign-in slot from the app's bundles, the layout with its navigation, and the development
one-time code exchange (loopback hosts only). Its build writes `dist/shell.json` and `dist/import-map.json`, which
Runway checks out by the exact version of the app's `@stackra/runway`. Free components only: a test fails on any
import of a paid UI library. Ported from the generic files of Figentra OS's console at `b342faa2` (MIT house header,
`ORIGIN.md` names the source). The hello-world `apps/console` member (`@figentra/console`, private) is removed; `pnpm
console` now runs this line.
