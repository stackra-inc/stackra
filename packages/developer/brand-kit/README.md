<!--
Stackra file contract:
Purpose: the reader's guide to @stackra/brand-kit: what it generates from a product's kit, how to run it and --check,
         its entries, and the app asset kit (an app's brand.yaml, the 36 slots, the placeholders, the commands).
Boundary: documentation only; the code is the source of truth for sizes and paths (src/core/constants).
Runtime: none
Governing contract: ADR 0441 (as amended: D17, D18, D19; the app asset kit, STA-3279); ADR 0340 (decisions 10, 11)
-->

# @stackra/brand-kit

The generic brand generator Runway runs in CI (ADR 0441 as amended in stackra-01). It reads
`<repo>/assets/brand/kit.json` and writes design tokens (through `@stackra/tokens`), HeroUI CSS, app and adaptive
icons, splash screens, favicons, the web manifest and store-screenshot frames with captions from `assets/store`.
`--check` writes nothing: it runs the kit file checklist, builds twice to prove the output is deterministic, and
compares a fresh build with the asset manifest already in the output folder. Generated files are never committed;
the asset manifest lists every one of them for the never-committed check (stackra-13).

It depends on no Figentra code (only `@stackra/contracts`, `@stackra/support` for `escapeXml` and `@stackra/tokens`). A parent kit (for Figentra products, `figentra/os/tools/brand-kit/figentra`) is a
folder of data passed as `--parent-kit-dir`: its `tokens/theme.json` sits under the kit's theme, and its endorsement
mark is a file the checklist looks for (`<by|powered-by>-<parent>*.svg` under `logos/` or `marks/`).

**Tier:** `tier:lib` (`packages/developer/brand-kit`).

## Run it

```sh
stackra-brand-kit                       # build every output into .stackra/brand/ and write asset-manifest.json
stackra-brand-kit --check               # checklist, determinism and drift; exit 1 on any issue
stackra-brand-kit --outputs tokens,heroui_css --parent-kit-dir ../os/tools/brand-kit/figentra
```

| Flag                | Default                | What                                                 |
| ------------------- | ---------------------- | ---------------------------------------------------- |
| `--root`            | the current directory  | repository root                                      |
| `--kit-dir`         | `assets/brand`         | the kit folder                                       |
| `--out-dir`         | `.stackra/brand`       | where outputs go; never committed                    |
| `--store-dir`       | `assets/store`         | `<app>/<locale>/captions.json`                       |
| `--screenshots-dir` | `.stackra/screenshots` | `<app>/<locale>/<screen>.png` the capture job leaves |
| `--parent-kit-dir`  | none                   | a parent kit's folder, read as data                  |
| `--outputs`         | the first eight codes  | comma-separated codes; the app asset kit's six on request |
| `--check`           | off                    | write nothing; report issues                         |

From code (Runway's brand step): `await runBrandKit({ root, check: true })` returns a `BrandCheckResult`.

## What a kit holds

| Kit path                                              | Read by                                         |
| ----------------------------------------------------- | ----------------------------------------------- |
| `kit.json`                                            | everything (`BrandKit`, checked)                |
| `README.md`, `versions.json`                          | the checklist                                   |
| `seed.json`                                           | the checklist, when `kit.json` has `seed: true` |
| `tokens/theme.json`                                   | tokens, HeroUI CSS and every colour             |
| `logos/app-icon/app-icon-{light,dark}.svg`            | app icons, Apple touch icon, web icons          |
| `logos/app-icon/adaptive-{foreground,monochrome}.svg` | Android adaptive icon                           |
| `logos/favicon/favicon.svg`                           | favicons                                        |
| `logos/splash/splash-{light,dark}.svg`                | splash screens                                  |
| `fonts/*.ttf`, `fonts/*.otf`                          | caption type in store frames                    |

Dark and monochrome sources are optional and fall back to their light ones. Sizes, paths and device frames are the
tables in `src/core/constants/`. Store frames: `ios_phone` 1290x2796 (6.9"), `ios_tablet` 2048x2732 (13"),
`android_phone` 1080x1920, `android_tablet_7` 1200x1920 and `android_tablet_10` 1600x2560; Google Play refuses a side
outside 320 to 3840 px or a long side over twice the short one, which a test keeps true.

## The app asset kit (an app's `assets/brand/brand.yaml`)

An app made with Stackra has no family kit. It declares one mark, one logo and two colours in
`assets/brand/brand.yaml`, and Stackra makes every icon, splash screen, favicon, web manifest, social image, README
banner and email logo from them. The schema is `@stackra/brand-kit/schema/brand.json`.

```yaml
# yaml-language-server: $schema=../../node_modules/@stackra/brand-kit/schema/brand.json
version: 1
name: { en: Acme, ar: أكمي } # must-have; English required
mark: mark.svg # must-have: the square symbol (SVG, or a PNG of at least 1024 x 1024)
markMono: mark.mono.png # optional: the one-colour mark (themed and notification icons)
logo: { light: logo.svg, dark: logo.dark.svg } # recommended: banner, email logo, social image
colors:
  brand: "#1C1E21" # must-have: icon background, opaque
  onBrand: "#E2E9F0" # must-have: at least 3:1 against brand
targets: [repository, email] # the slot families this repository ships
```

| Command                               | Does                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `stackra assets list [--all] [--json]` | each slot: size, file, still the Stackra placeholder (yes, no, missing), what if missing      |
| `stackra assets sync`                 | render every slot into `.stackra/brand/app/` with its asset manifest; `stackra gen` runs it    |
| `stackra assets check [--production]` | determinism and drift; placeholders warn, and fail with `--production`                        |

- **Slots.** `ASSET_SLOTS` lists 36: iOS 7, Android 9, web 11, desktop 6, repository 2, email 1. Each says its size,
  how it is filled (derived, copied, left to the system, listed, later) and what happens when it is missing. Store
  screenshots, the Play feature graphic (1024 x 500), store tiles and installer art are listed, never generated; the
  iOS Icon Composer file (`overrides.iosIconComposer`) is copied as it is; tray icons and installer art come later.
- **Where files land.** `.stackra/brand/app/`, never committed. With the `repository` family, `stackra gen` also writes
  the README banners and the GitHub social preview to `.github/assets/app/` (GitHub reads them from git) and the slot
  table between `<!-- stackra:assets:begin -->` and `<!-- stackra:assets:end -->` in `assets/brand/README.md`;
  `gen --check` fails when either is stale.
- **Placeholders.** `placeholders/` holds the approved Stackra marks, unchanged (`mark.svg`, `mark.mono.png`,
  `logo.svg`, `logo.dark.svg`) under their own `NOTICE`. `PLACEHOLDER_HASHES` recognises them whatever the file is
  called and whatever the line endings. Every file made from one is `placeholder: true` in the asset manifest; the
  doctor warns, and a production release refuses them. Replace the sources, never the made files.
- **Rendering.** resvg (WebAssembly) only, no native image library. A source is placed by a wrapper SVG (`composeSquare`,
  `composeCard`); `.ico` and `.icns` are framed by `encodeIco` and `encodeIcns`.

- **Release gate.** `releasePlaceholderFindings(root, families)` (and the throwing `assertNoPlaceholdersForRelease`)
  decides from the source files in `assets/brand/`, hashed now, never from the git-ignored manifest, and checks the
  required slots of the families a release ships whatever `targets` says: a store submission checks `mobile`, a web
  production release `web`. Recommended slots (the email logo, the banner) only warn. Runway runs it in the mobile
  job and the product build and deploy, refuses a deleted `brand.yaml` when the product ships mobile apps or web
  surfaces, hashes the images the built app's Expo config names (`expoIconPlaceholderFindings`; an `app.config.ts`
  is never executed, its `app.json` is read), and refuses a production submission of a build made from other brand
  sources (`brandSourcesFingerprint`, recorded in `build.json`).
- **Safety.** A source that is a symlink or leaves `assets/brand/`, an SVG with live `<text>` (convert it to paths),
  a JPEG, a PNG over 8192 px or a non-square icon source is a finding; the kit never writes through a symlinked
  README, `.github/assets/app` or output folder. Screenshot slots never read `.stackra/`, so the README block is the
  same on every machine.
- **`colors.onBrand`** is optional and informative (checked for 3:1 when given): monochrome slots are filled white,
  as Android's notification icon must be. `padding.adaptive` stops at 0.56 (the maskable circle);
  `padding.monochrome` (0.83) sizes the notification and monochrome web icons.

### Where this differs from the design report (2026-12-04)

| Area | Design | Built |
| --- | --- | --- |
| Output folder | `.stackra/brand/<family>/<target>/` | `.stackra/brand/app/<kind>/…`, one set per repository, apart from Runway's per-surface folders |
| Committed images (D3) | `.github/assets/brand/` | `.github/assets/app/`, apart from the "Built with Stackra" credit marks |
| Placeholder logo | the template's `stackra-horizontal.*` | core's approved wordmark (the horizontal marks are recognised by hash) |
| `stackra gen` | syncs when an input changed | renders every slot on every run, writing only files whose bytes changed |
| Release gate | a must-have slot of a shipped target | required slots of the family the release ships, decided from the sources |
| Expo and electron-builder keys | written by gen | not built yet: the Expo config still takes the template's icons |

From code: `await runAssetKit({ root, check: true })` returns an `AssetKitResult`; `await assetReport(root)` the slot
rows; `releaseBlockers(report)` the slots a production release refuses.

## Entry points

| Import                         | Holds                      | Exports                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@stackra/brand-kit/contracts` | `src/contracts/`: the leaf | `BrandOutput`, `Endorsement`, `KitStatus`, `AssetFamily`, `SlotChannel`, `SlotMake`, `SlotNeed`, `SlotState`; types `BrandDeclaration`, `AssetSlot`, `AssetSlotRow`, `AssetReport`, `AssetKitResult`, `AssetKitRunOptions`, `SlotFile`, `SourceRole`, `SourceStatus`, `BrandKit`, `BrandKitParent` (names are `@stackra/contracts` `LocalizedText`, English required), `BrandKitOptions`, `BrandKitRunOptions`, `KitInput`, `GeneratedFile`, `StoreCaption`, `StoreCaptionSet`, `SvgRenderer`, `AssetManifest`, `AssetManifestEntry`, `BrandCheckIssue`, `BrandCheckResult` |
| `@stackra/brand-kit`           | `src/core/`: the generator | `runBrandKit`, `readKit`, `generateBrand`, `missingSources`, `checkKitFiles`, `assetManifestOf`, `createResvgRenderer`, `parseBrandKitArgs`, `validateKitJson`, `storeFrameSvg`, `encodeIco`, `InvalidBrandKitError`; the app asset kit's `runAssetKit`, `assetReport`, `brandKitInput`, `parseBrandYaml`, `releaseBlockers`, `renderSlotBlock`, `spliceSlotBlock`, `isPlaceholder`, `placeholderHash`, `pngSize`, `encodeIcns`; data `BRAND_DEFAULTS`, `BRAND_SIZES`, `DEVICE_FRAMES`, `KIT_SOURCES`, `KIT_OUTPUTS`, `OUTPUT_SOURCES`, `ASSET_DEFAULTS`, `ASSET_SLOTS`, `FAMILY_OUTPUTS`, `PLACEHOLDER_HASHES`, `SOURCE_ROLES`, `BRAND_YAML_SCHEMA`                                           |
| bin `stackra-brand-kit`        | `src/node/brand-kit.ts`    | the command line                                                                                                                                                                                                                                                                                                                                       |

Entry barrels are generated, never authored (ADR 0294 decision 15); until `stackra gen` writes them (STA-339), each
`index.ts` is a stand-in barrel.

## Limits

- Captions wrap by character count, not measured glyph width; a very long caption may overflow its frame.
- The web manifest is English only (its `short_name` comes from `brand.yaml` `shortName.en`).
- An app run renders one set per repository; per-app overlays (`mobile.<app>.assets`) and writing the Expo and
  electron-builder config keys from the made files are not built yet.
- Rasterising is resvg (WebAssembly, the catalog's `@resvg/resvg-wasm`), with the kit's fonts and no system fonts.
