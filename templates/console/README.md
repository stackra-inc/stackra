<!--
Stackra file contract:
Purpose: what @stackra/stackra-console is: the stackra/console@0 shell line every Stackra app's web console runs in.
Boundary: this member only; the release mechanism is ADR 0481, the shell rules ADR 0436 (both as amended on 2026-12-04).
Runtime: browser
Governing contract: ADR 0436; ADR 0437; ADR 0441; ADR 0469; ADR 0481; ADR 0515.
-->

# @stackra/stackra-console

The Stackra console shell, line **`stackra/console@0`**. An app holds no console source: it names the surface in its
root `runway.yaml`, and the shell shows what its services declare.

```yaml
surfaces:
  console:
    shell: stackra/console@0
    delivery: static # or edge; packages: [...] adds extra pages
```

`stackra gen` writes the surface's bundle from the services' recorded resources (and the surface's `packages`) into
`.stackra/surfaces/console/`; `stackra dev` serves this line with that bundle and prints the console URL.

## How a page loads

1. The page holds the import map from `dist/shell.json` and the startup record (`#stackra-startup`, public data only):
   written by the edge, by a static surface's build (inline or as `startup.json` beside the page) or by the dev server.
2. `src/main.tsx` reads the record, trades a development one-time code for the tab's session (loopback hosts only),
   applies the tenant's theme tokens, imports each bundle and calls its `register` export with a `ShellRegistry`, then
   mounts the router with `ShellLayout` (the `@stackra/ui` app shell, the navigation the bundles registered, the
   sign-in slot) around the bundles' routes. A bundle that fails is reported in the chrome and skipped.
3. A service worker keeps the last good page for an installed console offline (PWA).

A bundle module:

```ts
export default function register(shell: ShellRegistry) {
  shell.route({ path: "orders", lazy: () => import("./orders.page") });
  shell.nav({ label: "Orders", path: "/orders", group: "Sales" });
}
```

## Sign-in

The line holds no identity. A bundle fills the sign-in slot (`shell.signIn(<Page />)`); while the tab has no session
the slot's page shows instead of the routes. In development `stackra dev` opens the console with a one-time code in
the URL fragment; the shell trades it at `/__stackra/dev/sign-in` for a session token, on `localhost`, `127.0.0.1` or
`[::1]` only, never under a tunnel.

## Presets

`preset: console` (the default: the tenant's staff, header and navigation) or `preset: portal` (its own realm, the
page alone), from `src/constants/console-presets.constant.ts`. A new preset is a change to this line.

## The import map

`src/constants/shared-modules.constant.ts`: React, React DOM, React Router, and the browser entries of `@stackra/ui`,
`@stackra/experience`, `@stackra/panel`, `@stackra/navigation`, `@stackra/clients`, `@stackra/i18n` and
`@stackra/query`. `vite build` makes each its own entry, so the shell and every bundle share one copy, and writes
`dist/shell.json` and `dist/import-map.json` (`src/build/shell-build.plugin.ts`). Free components only: no HeroUI Pro
and no `@stackra-pro/*` (ADR 0469; `src/__tests__/free-components.test.ts` fails on one).

## Release

Released with every core release in the `@stackra/*` changesets group: the version is core's, and Runway resolves a
`stackra/*` line to the exact version of the app's pinned `@stackra/runway`. `prepack` builds `dist/`, the only folder
in the tarball. Beside it the tarball carries the committed `stackra.manifest.json` (`stackra gen --manifests` writes
it; the workspace pack hook refuses a Stackra package without it).

## Local work on the line

`pnpm --filter @stackra/stackra-console dev` runs the shell alone on <http://localhost:3710> (a local record, no
bundles). `pnpm --filter @stackra/stackra-console test` runs its tests.

## Origin

The generic shell code came from Figentra OS's console line (`ORIGIN.md`). Figentra OS may build its own console on
this line and add its branding on top.
