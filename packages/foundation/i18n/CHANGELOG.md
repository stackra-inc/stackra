# @stackra/i18n

## 0.39.0

### Patch Changes

- @stackra/money@0.39.0
  - @stackra/config@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/support@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
  - @stackra/support@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/money@0.38.0
  - @stackra/config@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/money@0.37.1
  - @stackra/config@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/support@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [59bd64d]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/support@0.37.0
  - @stackra/money@0.37.0

## 0.36.1

### Patch Changes

- @stackra/money@0.36.1
  - @stackra/config@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/support@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/money@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/support@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/money@0.35.0
  - @stackra/support@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/support@0.34.0
  - @stackra/money@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/money@0.33.1
  - @stackra/config@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Minor Changes

- 4937622: Three kit blocks (ADR 0504). `@stackra/scope/react` adds `ScopePicker`: the host's scopes as a tree nested by path,
  or a search field above `searchThreshold` scopes (8 by default); choosing one sets the active scope that `useScope`
  reads. `@stackra/entitlements` gains a `./react` entry with `EntitlementGate`, which shows its children only while the
  plan grants an entitlement (asked through the container's `EntitlementSource`), its `fallback` otherwise, and nothing
  while the answer is pending. `@stackra/i18n/react` adds a headless `LocaleSwitcher` that binds @stackra/ui's
  `LocaleSwitcher` props to the nearest `I18nProvider`, remembers the choice and switches through `setLocale` or the
  host's `onChange`. Every word comes from the host.

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/money@0.33.0
  - @stackra/validation@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/money@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/support@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Minor Changes

- 0f05f60: Dates follow the tenant's calendar. `@stackra/i18n` adds `CalendarSystem` (`gregory`, `islamic-umalqura`, Intl's
  names). `formatDateTime` and `dateTimeFormatIn` take a `calendar` (Gregorian by default; an explicit
  `options.calendar` wins), and `I18nProvider` takes a `calendar` prop that `useDateTime` writes in. `@stackra/settings`
  adds `DisplaySettings` (key `display`, platform, product and tenant scopes, sent to clients) with `calendar`,
  Gregorian by default: the server reads it and passes it to `formatDateTime`, and an app passes it to `I18nProvider`.

### Patch Changes

- @stackra/money@0.31.0
  - @stackra/config@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/support@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/money@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Patch Changes

- @stackra/money@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- @stackra/money@0.28.0
  - @stackra/config@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/support@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/money@0.27.0
  - @stackra/config@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/support@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/money@0.26.0
  - @stackra/config@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/support@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/money@0.25.0
  - @stackra/config@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/support@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/money@0.24.0
  - @stackra/config@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/support@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/money@0.23.0
  - @stackra/config@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/support@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/money@0.22.0
  - @stackra/config@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/support@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/money@0.21.0
  - @stackra/config@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
  - @stackra/validation@0.20.0
  - @stackra/money@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/money@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- @stackra/money@0.18.1
  - @stackra/config@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/support@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/money@0.18.0
  - @stackra/config@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/support@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/money@0.17.2
  - @stackra/config@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/support@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/money@0.17.1
  - @stackra/config@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/support@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/money@0.17.0
  - @stackra/config@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/support@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/money@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- @stackra/money@0.15.0
  - @stackra/config@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/support@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/money@0.14.4
  - @stackra/config@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/support@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/money@0.14.3
  - @stackra/config@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/support@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- @stackra/money@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- @stackra/money@0.14.1
  - @stackra/config@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/support@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/money@0.14.0
  - @stackra/config@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/support@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/money@0.13.0
  - @stackra/config@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/support@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/money@0.12.0
  - @stackra/config@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/support@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/money@0.11.1
  - @stackra/config@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/support@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/money@0.11.0
  - @stackra/config@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/support@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/money@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/config@0.9.0
  - @stackra/money@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- @stackra/money@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- @stackra/money@0.7.1
  - @stackra/config@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/support@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/money@0.7.0
  - @stackra/config@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/support@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/money@0.6.1
  - @stackra/config@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/support@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- @stackra/money@0.6.0
  - @stackra/config@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/support@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/money@0.5.1
  - @stackra/config@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/support@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- d7f72d3: `@stackra/i18n/react` exports the named return types of its hooks: `Translation`, `MoneyFormatter`, `LocaleState` and
  `LocaleChoice`. A consumer's exported class that keeps a hook's result in a field (`readonly i18n = useTranslation()`)
  now emits declarations; before, `tsc --declaration` refused it with TS4029, since the type could not be named.
- @stackra/money@0.5.0
  - @stackra/config@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/support@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [58c7da9]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/support@0.4.0
  - @stackra/config@0.4.0
  - @stackra/money@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/config@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/money@0.3.0
  - @stackra/support@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/money@0.2.0
  - @stackra/config@0.2.0
  - @stackra/support@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- e1dde33: `@stackra/i18n/native` imports its Expo libraries itself (STA-1534): new `deviceLanguageTags()` and `deviceRegion()`
  read the phone's languages and region from expo-localization, so an app no longer passes `getLocales()` and
  `getCalendars()` in; `useLanguageSwitcher()` and `<LanguageSwitcher />` reload through expo-updates' `reloadAsync`
  unless a `reload` is passed, and on Android 13 and later open the per-app language screen (`APP_LOCALE_SETTINGS` for
  the app's package) through expo-intent-launcher. expo-localization, expo-updates, expo-intent-launcher and
  expo-constants are new optional peers.
- 6d04650: Native apps follow the phone's language and region (STA-1534). `I18nConfig.nativeSwitcher` (`NativeSwitcher`:
  `system`, the default, or `in_app`) decides who owns the language choice; `nativeSwitcherMode` runs `in_app` below
  Android 13. New `./native` entry with `useLanguageSwitcher()` and `<LanguageSwitcher />`: under `system` choosing opens
  the phone's language screen for the app, under `in_app` it switches through `setLocale` and, across right-to-left,
  flips the layout and calls the app's `reload`. New pure helpers `startingLocale`, `matchDeviceLocale` and
  `regionFormat` (the phone's region, clock, first weekday, units and time zone, with an account or business override);
  `I18nProvider` takes a `region` prop and `useDateTime` formats in its zone. React Native is a new optional peer.
- 2787c1e: Add `@stackra/i18n`: the `Locale` enum (`en`, `en-US`, `ar`, `ar-SA`, each with its endonym), `NumberingSystem`
  (Latin by default, Arabic-Indic, or the user's own) and `LocaleUrlStrategy`; `I18nConfig`, the configuration a member
  overrides with its locales, right-to-left set, fallback chains, digits and URL strategy, validated by its shipped
  `I18nConfig$`; the ICU engine `formatMessage` over namespaced catalogues, `mergeCatalogues` for regional overlays
  merged along the fallback chain, and `keys`, which builds the typed `I18nKey` tree gen writes into `#stackra/i18n`.
  `./react` adds `I18nProvider` and the hooks `useTranslation`, `useLocale`, `useLocaleChoice` (the visitor's remembered
  choice, never read to redirect), `useMoney`, `useNumber` and `useDateTime`, all in the active locale and digits.
- d9d5187: Ship the seven languages (STA-788, ADR 0403): `Locale` gains `es`, `es-US`, `it` and `nl`, and every case carries its
  default week start and clock. Add `HourCycle`, `LocaleFormat`, `localeFormat` and `I18nConfig.formats` (a per-locale
  override), build every Intl tag with the `hc` keyword, put the active format in the provider's state, and add
  `DisplayUnit` and `formatQuantity` for imperial display over metric storage.
- fd1a986: Add the `ar-AE`, `ar-EG`, `fr` and `de` locales (the Arabic overlays right-to-left by default), `normalizeArabic`,
  `withDigits`, `formatAddress`, `countryName`, `formatLength` with `LengthUnit` (cm and inches over `@stackra/support`'s
  exact `Quantity`), and a `./contracts` entry with the `TranslationProvider`, `Geocoder` and `AddressAutocomplete` ports
  (OS-182).
- c34bf79: `GeoPoint` has one home, `@stackra/contracts`. Breaking: `@stackra/rules/contracts`, `@stackra/shipping/contracts` and
  `@stackra/i18n/contracts` no longer export their identical copies; import `GeoPoint` from `@stackra/contracts` (STA-1383).
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.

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
- 2612a7e: One rounding vocabulary (STA-1383). Breaking: `Rounding` moves from `@stackra/money` to `@stackra/contracts` (same
  four codes, same order); import it from `@stackra/contracts`. `@stackra/support`'s `QuantityRounding` stays a
  dependency-free union and is documented, and type-tested in money, as the `down`, `up` and `half_up` subset of it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [c56d7fe]
- Updated dependencies [2787c1e]
- Updated dependencies [5fe0327]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/money@0.1.0
  - @stackra/support@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
