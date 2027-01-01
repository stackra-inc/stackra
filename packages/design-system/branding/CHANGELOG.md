# @stackra/branding

## 0.39.0

### Patch Changes

- @stackra/filesystem@0.39.0
  - @stackra/media@0.39.0
  - @stackra/tokens@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/tenancy@0.39.0
  - @stackra/settings@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/tenancy@0.38.0
  - @stackra/settings@0.38.0
  - @stackra/filesystem@0.38.0
  - @stackra/media@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- @stackra/filesystem@0.37.1
  - @stackra/media@0.37.1
  - @stackra/tokens@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/i18n@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/tenancy@0.37.1
  - @stackra/settings@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [befec98]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [befec98]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [ff37f93]
- Updated dependencies [57cf299]
- Updated dependencies [ef7a475]
- Updated dependencies [d27fa09]
- Updated dependencies [0a5a949]
- Updated dependencies [1590f47]
- Updated dependencies [33a32a6]
- Updated dependencies [f135059]
- Updated dependencies [d80908e]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
  - @stackra/tokens@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/media@0.37.0
  - @stackra/settings@0.37.0
  - @stackra/tenancy@0.37.0
  - @stackra/container@0.37.0
  - @stackra/filesystem@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/i18n@0.37.0

## 0.36.1

### Patch Changes

- @stackra/filesystem@0.36.1
  - @stackra/media@0.36.1
  - @stackra/tokens@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/tenancy@0.36.1
  - @stackra/settings@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [cb6eb77]
  - @stackra/tenancy@0.36.0
  - @stackra/media@0.36.0
  - @stackra/settings@0.36.0
  - @stackra/filesystem@0.36.0
  - @stackra/tokens@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [b47df0b]
- Updated dependencies [31613c2]
- Updated dependencies [22c9a21]
- Updated dependencies [ad89035]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/media@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/tenancy@0.35.0
  - @stackra/container@0.35.0
  - @stackra/filesystem@0.35.0
  - @stackra/tokens@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/settings@0.35.0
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
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [b9a0694]
- Updated dependencies [e4c3068]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [6add9b1]
- Updated dependencies [80130cb]
- Updated dependencies [fd33bf4]
- Updated dependencies [a58031a]
- Updated dependencies [dcd828c]
- Updated dependencies [2e0edff]
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/filesystem@0.34.0
  - @stackra/media@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/tokens@0.34.0
  - @stackra/container@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/settings@0.34.0
  - @stackra/tenancy@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/tenancy@0.33.1
  - @stackra/settings@0.33.1
  - @stackra/filesystem@0.33.1
  - @stackra/media@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/i18n@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/tokens@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [4937622]
- Updated dependencies [93d63bb]
- Updated dependencies [628b60d]
- Updated dependencies [03da426]
- Updated dependencies [93d63bb]
  - @stackra/i18n@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/settings@0.33.0
  - @stackra/tenancy@0.33.0
  - @stackra/media@0.33.0
  - @stackra/filesystem@0.33.0
  - @stackra/tokens@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- @stackra/filesystem@0.32.0
  - @stackra/media@0.32.0
  - @stackra/tokens@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/i18n@0.32.0
  - @stackra/tenancy@0.32.0
  - @stackra/settings@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [0f05f60]
  - @stackra/i18n@0.31.0
  - @stackra/settings@0.31.0
  - @stackra/media@0.31.0
  - @stackra/tenancy@0.31.0
  - @stackra/filesystem@0.31.0
  - @stackra/tokens@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 678b5c5: `BrandReader#bytes(image)` reads a resolved brand image's original bytes from the media disk, so a surface that embeds
  it (a printed document's logo) never fetches its URL. It returns `null` when the file has gone (STA-2644).
- 7323fec: New package `@stackra/branding`: a tenant's brand profile every surface reads at run time. `BrandingSettings` (platform
  and tenant scope) holds the display name per locale, the logo and mark (ids of files in `BrandAssetsBucket`) and the
  primary and accent colours, with WCAG contrast rules (4.5:1 for text on the primary, 3:1 for the accent against white)
  whose refusal, `BrandColorContrastError`, names the measured ratio and the minimum. `BrandAssetsBucket` takes PNG and
  JPEG only, at most 512 KiB, with `print`, `email` and `mark` variants. `BrandReader#profile(locale)` resolves the
  profile tenant, then platform, then plain, with each colour's on-colour (STA-2644). A colour that fails its rule is
  ignored at read (the next readable layer, else none), so one tenant's bad colour never breaks its documents. Limits:
  it is not refused on save until settings checks writes against the group's schema, and the reader has no cache or
  change event yet.

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8084b3a]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [bed3456]
- Updated dependencies [d5ffcdd]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a03990d]
- Updated dependencies [c8e7592]
- Updated dependencies [11def65]
- Updated dependencies [d5a7d0a]
- Updated dependencies [d3c8b27]
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/filesystem@0.30.0
  - @stackra/settings@0.30.0
  - @stackra/media@0.30.0
  - @stackra/container@0.30.0
  - @stackra/tenancy@0.30.0
  - @stackra/tokens@0.30.0
  - @stackra/i18n@0.30.0
  - @stackra/validation@0.30.0

Written by Changesets on release; never edited by hand.
