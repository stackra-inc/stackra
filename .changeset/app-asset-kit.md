---
"@stackra/brand-kit": minor
"@stackra/cli": minor
"@stackra/runway": minor
"@stackra/repo-checks": minor
---

The app asset kit (STA-3279, ADR 0441 as amended): an app declares one mark, one logo and two colours in
`assets/brand/brand.yaml` (schema `@stackra/brand-kit/schema/brand.json`), and Stackra renders every slot of the
families it targets (repository, email, web, mobile, desktop) into `.stackra/brand/app/` with resvg (WebAssembly).
The brand kit gains the 36-slot catalogue (`ASSET_SLOTS`), six outputs (maskable and monochrome web icons, the
Android notification icon, the email logo, the social images, the README banner, the desktop `.icns`, `.ico` and
Linux set), the Stackra placeholders in `placeholders/` with their NOTICE and a normalised hash list
(`PLACEHOLDER_HASHES`), and `runAssetKit`, `assetReport` and `releaseBlockers`. The CLI adds `stackra assets list`,
`sync` and `check [--production]`; `stackra gen` renders the slots, the committed README banners and social preview
(`.github/assets/app/`) and the README slot block, and `gen --check` fails when they drift; `stackra doctor` shows a
Brand group that warns while placeholders remain; `stackra check` and `stackra validate` run a new `assets` phase.
Runway refuses a production mobile build, every store submission and a production web build or publish while a
required slot of that family is still a Stackra placeholder, decided from the sources in `assets/brand/`
(`releasePlaceholderFindings`, `brandReleaseIssues`), and also when `brand.yaml` was deleted, when the built app's
Expo config names a Stackra image, or when a production submission's build was made from other brand sources
(`build.json` records `brand`); Runway now depends on `@stackra/brand-kit`. The repository checks keep `@stackra/brand-kit/schema/*.json` as JSON (`MUST_STAY_JSON`).

Compatibility: a repository without `assets/brand/brand.yaml` is unchanged (every new step skips it). A family kit run
(`stackra-brand-kit` without `--outputs`) still makes only the eight outputs it made before; the web manifest gains an
`id` and, when the kit has a maskable source, its maskable and monochrome icons; the app icon output adds the 512 Google
Play icon.
