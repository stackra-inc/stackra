<!--
Stackra file contract:
Purpose: what @stackra/stackra-landing is: the stackra/landing@0 shell line a Stackra app's public landing site runs in.
Boundary: this member only; the release mechanism is ADR 0481, the shell rules ADR 0436 (as amended on 2026-12-04 and
          2026-12-08), landing content ADR 0440.
Runtime: browser
Governing contract: ADR 0436; ADR 0437; ADR 0440; ADR 0441; ADR 0469; ADR 0481; ADR 0515.
-->

# @stackra/stackra-landing

The Stackra landing shell, line **`stackra/landing@0`**. An app holds no landing source: it names the surface in its
root `runway.yaml`, keeps its pages as experience documents under `assets/landing/`, and may add landing packages.
It needs no Figentra licence and no access to Figentra OS; `os/landing@1` is unchanged and stays Figentra's line.

```yaml
surfaces:
  landing:
    shell: stackra/landing@0
    content: assets/landing # index.json is "/", about.json is "/about"
    delivery: static # or edge
    packages: ["@acme/acme-ui"] # optional: each package's ./landing entry
```

`stackra gen` writes the surface's bundle into `.stackra/surfaces/landing/`: one seed page per JSON file in `content`
(`index.json` or `home.json` is the home page), then each package's `./landing` entry. `stackra dev` serves this line
with that bundle; `stackra build --product` and `stackra deploy` build and publish it like the console line.

## How a page loads

1. The page holds the import map from `dist/shell.json` and the startup record (`#stackra-startup`, public data only),
   written by an edge, by a static site's build (inline or as `startup.json` beside the page) or by the dev server. An
   edge with an experience service may also write the page's published document (`#stackra-document`).
2. `src/main.tsx` reads the record, applies the tenant's theme tokens, imports each bundle and calls its `register`
   export with a `LandingRegistry`, then mounts the router with `LandingLayout` (the `@stackra/ui` design system in the
   record's language, light or dark, left to right or right to left, and the header with the registered links).
3. At each path `LandingPage` draws the path's experience document (the edge's, else the bundle's seed page) with the
   `@stackra/experience` renderer, then, on the home page, the sections the packages added. A path with nothing shows a
   not-found page. A bundle that fails is reported in the chrome and skipped.

A landing package's `./landing` entry (what `stackra new ui-package --entries landing` scaffolds):

```tsx
export default function register(site: LandingRegistry) {
  site.section({ key: "acme:pricing", order: 10, element: <Pricing /> });
  site.nav({ label: "Pricing", href: "/#pricing" });
  site.route({ path: "contact", element: <Contact /> });
}
```

`site.page(path, document)` gives a page as a document; gen uses it for the `content` folder.

## Words

The chrome's own words (the navigation label, the failed-part notice, the not-found page) are in
`src/constants/landing-messages.constant.ts`, in English and Arabic. Every other word is the content's or a package's.

## The import map

`src/constants/shared-modules.constant.ts`: React, React DOM, React Router, and the browser entries of `@stackra/ui`,
`@stackra/experience` and `@stackra/i18n`. `vite build` makes each its own entry, so the shell and every bundle share
one copy (and one block registry), and writes `dist/shell.json` and `dist/import-map.json`
(`src/build/shell-build.plugin.ts`). Free components only: no HeroUI Pro and no `@stackra-pro/*` (ADR 0469;
`src/__tests__/free-components.test.ts` fails on one).

## Release

Released with every core release in the `@stackra/*` changesets group: the version is core's, and Runway resolves a
`stackra/*` line to the exact version of the app's pinned `@stackra/runway`. `prepack` builds `dist/`, the only folder
in the tarball besides the committed `stackra.manifest.json`.

## Local work on the line

`pnpm --filter @stackra/stackra-landing dev` runs the shell alone on <http://localhost:3720> (a local record, no
bundles, the not-found page). `pnpm --filter @stackra/stackra-landing test` runs its tests.

## Origin

The boot, build and dev plugins are the console line's (`templates/console`), adapted; the shape follows Figentra
OS's landing line (`ORIGIN.md`).
