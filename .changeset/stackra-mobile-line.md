---
"@stackra/stackra-mobile": patch
"@stackra/repo-checks": patch
---

Add `stackra/mobile@0`, Stackra's own mobile shell line (STA-3661): an MIT Expo and HeroUI Native app that any Stackra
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
