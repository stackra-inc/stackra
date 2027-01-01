# @stackra/platform

## 0.39.0

### Patch Changes

- @stackra/filesystem@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/state@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/filesystem@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/state@0.38.0

## 0.37.1

### Patch Changes

- @stackra/filesystem@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/state@0.37.1

## 0.37.0

### Minor Changes

- ed73bf9: **Generated code now typechecks, and every library member checks it.** The `library` preset of `@stackra/typescript-config` includes `.stackra/gen` and `.stackra/entry`, so a type error in what `stackra gen` writes (a schema, its `X$Check`, the wiring) fails the member's own `typecheck` instead of hiding until a consumer builds it. Every member of this repo passes with it (STA-1605).
  
  What gen writes differently:
  
  - **Object and array defaults** are `withDefault(schema)(() => literal)`, a new `@stackra/validation` export (with the type `DefaultLiteral`): the literal is typed by the field's output, so a nested code stays its literal type, a record keeps its value type and a nested `Duration` may be its ISO 8601 text. Before, zod's overloads widened `"page"` to `string` (TS2769).
  - **`X$Check`** leaves out a model's computed getters and reads a generic shape (`ChangeBase<S>`) over `any` arguments (TS2344, TS2314). `Fields` and `InputFields` drop symbol keys such as MikroORM's `[OptionalProps]`.
  - **The `~defaults` brand** is no longer written for a model or a generic shape, and the entity files no longer list it (TS2741, TS2428).
  - **A driver-name field** whose port has no driver reaching the member is `z.string()` instead of `z.enum([])`, which refused every value.
  - **Wiring**: an authored `DriverRegistry` augmentation (a package stand-in naming every driver of its port) is not declared a second time (TS2717); a client entry's same-named driver variant no longer duplicates the neutral one (TS1117); a package's `./worker` driver is listed only in a Worker member's wiring, except a portable one its `./node` entry also exports (`TurnstileCaptchaVerifierDriver`, ADR 0127): the manifest records that entry as `node` (`@stackra/platform`'s is regenerated), and a service or app lists it from `@stackra/platform/node`, so a service injecting `CaptchaVerifier` keeps `turnstile` beside `memory`; an imported class keeps the name its import gives it (`MikroORM` from `@mikro-orm/postgresql`, TS2305). `Wiring.platform` admits `Container`, whose constructor is private.
  - **No module for a member off the container**: a member that does not declare `@stackra/container` gets no `module` class in its manifest, since gen writes it no `module.ts` (TS2307 in `.stackra/entry`).
  
  ### Driver names (manifest change)
  
  A port named after its member (`PlatformPushTransport` of `platform`, `RunwayProvider` of `runway`, `FiscalSigner` of `fiscal`) now also strips the rest of its name from a driver file's stem, as ADR 0263 names drivers by file prefix: `expo-push-transport.driver.ts` is `expo` (was `expo_push_transport`), `cloudflare-workers-provider.driver.ts` is `cloudflare_workers`, `cades-signer.driver.ts` is `cades`. These are the names the packages' own `DriverRegistry` stand-ins already used. A config that selected one of these drivers by its old long name selects it by the short name now; the committed manifests of `@stackra/platform`, `@stackra/runway` and `@stackra/fiscal` are regenerated. These three packages take a minor bump for it. An old name is no longer one of the port's drivers, so the container fails at boot naming the field, the value and the drivers, and never takes another driver in its place. A package that declares a port and the config field that selects its driver, but no driver of it (`@stackra/query`'s `QueueLeader`), now records that field in its manifest with no candidate: a host that lists another package's driver of the port selects it by that field and refuses a name that is none of its drivers, where before it took the only driver whatever the field said.
  
  Package schema fixes the new check found: `@stackra/analytics` destination `include` and `exclude` are optional, as `AnalyticsDestination` states (absent takes every event); `@stackra/panel`'s `pdfPage.heightMm` admits `undefined`; `@stackra/settings` stores a list of strings, as `SettingValue` allows; `@stackra/registry` states a catalogue action's `kind` and `dataClass`.
  
  Upgrading: run `stackra gen` and commit the regenerated manifests. A library member on the `library` preset now typechecks its generated files; fix what it reports in the source gen reads.

### Patch Changes

- 007c81a: `DriverName<CaptchaVerifier>` is now `"memory" | "turnstile"` instead of `never` (STA-3600). The package registers its
  two captcha drivers in the `DriverRegistry` under `platform.CaptchaVerifier`, and `./contracts` exports the names as
  `CaptchaVerifierDriverName`, so a service can declare `captcha: DriverName<CaptchaVerifier> = "turnstile"` in its config
  schema and pick the driver per environment in its runway values. A type test keeps the names in step with the
  candidates in the committed manifest.
- ea2d929: `@stackra/platform` now exports `CaptchaFailedError` (code `captcha_failed`) from `.`, so every product refuses a failed
  captcha with the same code instead of declaring its own (STA-3605). It is a `Forbidden` refusal (403), like the other
  checks that refuse a request before it runs (`csrf_token_invalid`, `origin_not_allowed`), not retryable as sent (the
  form asks for a fresh captcha), and it carries no details. The action that asked throws it when
  `CaptchaVerifier.verify` answers `false`; a provider outage still throws a plain `Error`. The package now depends on
  `@stackra/errors`, and the manifest lists the new code.
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [befec98]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/filesystem@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/storage@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/state@0.37.0

## 0.36.1

### Patch Changes

- @stackra/filesystem@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/state@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/filesystem@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/state@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/filesystem@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/state@0.35.0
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
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/filesystem@0.34.0
  - @stackra/container@0.34.0
  - @stackra/state@0.34.0
  - @stackra/storage@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/filesystem@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/state@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/filesystem@0.33.0
  - @stackra/state@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/filesystem@0.32.0
  - @stackra/state@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/filesystem@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0
  - @stackra/state@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8084b3a]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a03990d]
  - @stackra/contracts@0.30.0
  - @stackra/filesystem@0.30.0
  - @stackra/container@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/state@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/filesystem@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/state@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/filesystem@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0
  - @stackra/state@0.28.0

## 0.27.0

### Patch Changes

- @stackra/filesystem@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0
  - @stackra/state@0.27.0

## 0.26.0

### Patch Changes

- @stackra/filesystem@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0
  - @stackra/state@0.26.0

## 0.25.0

### Patch Changes

- @stackra/filesystem@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0
  - @stackra/state@0.25.0

## 0.24.0

### Patch Changes

- @stackra/filesystem@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0
  - @stackra/state@0.24.0

## 0.23.0

### Patch Changes

- @stackra/filesystem@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0
  - @stackra/state@0.23.0

## 0.22.0

### Patch Changes

- @stackra/filesystem@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0
  - @stackra/state@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/filesystem@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/state@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/filesystem@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/config@0.20.0
  - @stackra/state@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- cb26737: Secrets now come from SOPS files keyed by Google Cloud KMS, not Infisical (ADR 0525). `@stackra/config` no longer
  ships the Infisical secret store: `InfisicalSecretStoreDriver`, `InfisicalConfig`, `InfisicalConfig$` and
  `InfisicalOptions` are removed, with the `infisical` candidate of the `SecretStore` port and the
  `INFISICAL_CLIENT_ID` and `INFISICAL_CLIENT_SECRET` env rows. The `SecretStore` candidates are now `memory` and
  `aws_secrets_manager`; a deployed runtime still reads the platform's own store through `envSecrets`. Re-run
  `stackra gen` after upgrading so a committed `stackra.manifest.json` drops the `infisical` candidate. The other
  packages only update comments and docs that named Infisical as the runtime store.

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/filesystem@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/state@0.19.0

## 0.18.1

### Patch Changes

- @stackra/filesystem@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/state@0.18.1

## 0.18.0

### Patch Changes

- @stackra/filesystem@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/state@0.18.0

## 0.17.2

### Patch Changes

- @stackra/filesystem@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/state@0.17.2

## 0.17.1

### Patch Changes

- @stackra/filesystem@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/state@0.17.1

## 0.17.0

### Patch Changes

- @stackra/filesystem@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/state@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/filesystem@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/config@0.16.0
  - @stackra/state@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/filesystem@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/state@0.15.0

## 0.14.4

### Patch Changes

- @stackra/filesystem@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/state@0.14.4

## 0.14.3

### Patch Changes

- @stackra/filesystem@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/state@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/filesystem@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/state@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/filesystem@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/state@0.14.1

## 0.14.0

### Patch Changes

- @stackra/filesystem@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/state@0.14.0

## 0.13.0

### Patch Changes

- @stackra/filesystem@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/state@0.13.0

## 0.12.0

### Patch Changes

- @stackra/filesystem@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/state@0.12.0

## 0.11.1

### Patch Changes

- @stackra/filesystem@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/state@0.11.1

## 0.11.0

### Patch Changes

- @stackra/filesystem@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/state@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/filesystem@0.10.0
  - @stackra/state@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/filesystem@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0
  - @stackra/state@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/filesystem@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/state@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/filesystem@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/state@0.7.1

## 0.7.0

### Patch Changes

- @stackra/filesystem@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/state@0.7.0

## 0.6.1

### Patch Changes

- @stackra/filesystem@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/state@0.6.1

## 0.6.0

### Patch Changes

- @stackra/filesystem@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0
  - @stackra/state@0.6.0

## 0.5.1

### Patch Changes

- @stackra/filesystem@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1
  - @stackra/state@0.5.1

## 0.5.0

### Patch Changes

- @stackra/filesystem@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/state@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/filesystem@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/config@0.4.0
  - @stackra/state@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/filesystem@0.3.0
  - @stackra/state@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Minor Changes

- 6f67da8: Add `killSwitchServiceWorker()` to `@stackra/platform/sw`: the source of a self-retiring `sw.js` (ADR 0325 rule 18).
  Published at the installed worker's URL, it activates at once, deletes every cache, unregisters itself and reloads the
  open tabs (runbook: deploys, "Retire a service worker").

### Patch Changes

- 3d18ae6: Fix a launch crash on iOS: `ExpoSystemSettingsDriver.tracking()` called expo-tracking-transparency's status read,
  which is fatal (`RCTFatal`) in an app without `NSUserTrackingUsageDescription`. Tracking now reads `denied` without
  calling the library unless the host sets `asksForTracking` (a driver subclass, added with the plugin and its usage
  string); `requestTracking()` then never prompts.
- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/filesystem@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0
  - @stackra/state@0.2.0

## 0.1.0

### Minor Changes

- 9277eeb: Kiosks, lanes and gates (STA-801, ADR 0428 to 0430): `KioskSurface` and `useKiosk` (web and native) with idle reset,
  reach layout, high contrast and audio announcements; `KioskConfig` (`platform.kiosk`) and `enterKioskOnLaunch`;
  `Scale.onWeight` weight streams; the `AccessController` port with its `memory` driver, Ed25519 receipt tokens
  (`signReceiptToken`, `verifyReceiptToken`, `importReceiptPublicKey`) and `ExitGateService`; the `external` customer
  display driver over the native `StackraCustomerDisplay` module; `BASE_DEVICE_CATALOGUE` and `deviceCatalogueOf`.
  `Scale` gains an abstract `onWeight`: a custom `Scale` driver must implement it.
- 3a94a6e: Follow the phone's system-owned settings (STA-1536): the `SystemSettings` port with its memory driver and the abstract
  `ExpoSystemSettingsDriver` (App Tracking Transparency, Low Power Mode, an expensive connection, background refresh and
  the settings deep link), `createNotificationChannels` for one Android channel per category, `OutboundPush.channelId`,
  and `ConsentLedger.setAppTrackingDenied`, which refuses marketing on the client and in the signed snapshot.
- de4d77d: Add `AppIcon` (STA-1541): alternate home-screen icons per brand, season or tenant, switched with `useAppIcon()`. Ships
  the memory driver, `ExpoAppIconDriver` over expo-alternate-app-icons, `AppIconConfig` (`platform.app_icon`, the icon
  names the build carries) and the `app_icon` refusal code.
- 072dc7e: Add the opt-in app lock (STA-1537): the `AppLock` port, `AppLockConfig` (`platform.app_lock`, off by default, with the
  time in the background before it locks again, the passcode fallback and per-role overrides), `appLockPolicy`, the
  memory driver, `ExpoAppLockDriver` over expo-local-authentication, and `AppLockGate`, which prompts on launch and on
  return, and covers the app in the app switcher. Ships `platform::app_lock.*` in seven locales.
- b58ebce: Rename the `./electron` entry to `./desktop` (ADR 0345 decision 9): `Bridge`, `PickFolderBridge` and
  `ElectronPlatformDriver` keep their names, so only the import path changes (`@stackra/platform/desktop`). Add
  `ExpoPlatformDriver` to `./native`, the `Platform` driver of the Expo target: online state from NetInfo, local
  notifications and the badge from expo-notifications, the share sheet from React Native, haptics from expo-haptics and
  the barcode scanner from expo-camera; `has` answers false for file handling, share target and install. NetInfo,
  expo-camera and expo-haptics are new optional peers.
- 1723c05: Add `SystemPermissions` (STA-1536), the one permission helper for camera, location, photos, Bluetooth and microphone:
  it reads and asks, answers `granted`, `denied` or `blocked`, and opens the OS settings when blocked. Ships the memory
  driver, the abstract `ExpoSystemPermissionsDriver` and the `platform::permissions.*` explanations in seven locales.
- d15a219: `ExpoSystemPermissionsDriver` is concrete (STA-1536): it imports expo-camera, expo-location and expo-media-library
  itself, so an app binds it directly instead of subclassing it to hand the libraries over; a test subclass can still
  replace `modules`. expo-location and expo-media-library are new optional peers.
- 8ce76e9: `ExpoSystemSettingsDriver` is concrete (STA-1536): it imports expo-tracking-transparency, expo-battery and
  expo-background-task itself, so an app binds it directly instead of subclassing it to hand the libraries over; a test
  subclass can still replace `modules`. The three Expo libraries are new optional peers.
- c46f32f: Add the `KioskMode` and `SecondScreen` ports with memory and Electron main-process drivers, the
  `SetKioskModeBridge` (`platform.kiosk.set`) and `ShowSecondScreenBridge` (`platform.screen.second`),
  `DesktopConfig.kioskOnLaunch`, and the `Capability.CardTerminal` code.
- 2c2beca: `WindowKind.Kiosk`, and `browserWindowOptions` in `./desktop`, which maps a `DesktopConfig.windows` entry to Electron
  `BrowserWindow` options (a kiosk window is full-display, frameless and cannot be closed) (STA-925, ADR 0449).
- 9e63234: `LiveActivities` follow-ups (STA-1539): `ExpoLiveActivitiesDriver` keeps each running activity's id in storage, so an
  activity started before a relaunch is updated and ended rather than started twice; on Android the same calls post an
  ongoing notification through expo-notifications; `pushToken` and `onPushToStartToken` give the app the APNs tokens its
  server pushes to. `LiveActivityConfig` gains `androidChannelId`, `apnsBundleId` and `apnsEnvironment`.
- 04a0f8c: Add `LiveActivities` (STA-1539): an order or booking in progress on the iPhone Lock Screen and in the Dynamic Island,
  shown, updated and ended by the product. Ships the memory driver, `ExpoLiveActivitiesDriver` with the `OrderProgress`
  layout on expo-widgets and Expo UI (optional peers), and `LiveActivityConfig` for how long an ended activity stays.
- 544b42d: Add `LiveActivityPushes` (STA-1539), the server half of `LiveActivities`: start, update or end an activity remotely
  by pushing to the token the device handed over. Ships `MemoryLiveActivityPushesDriver` and
  `ApnsLiveActivityPushesDriver` (`./node`), an APNs `liveactivity` push over HTTP/2 signed with the `APNS_*` secrets.
- 2787c1e: Add `@stackra/platform`, the target capabilities of the programming model v3.1 (it absorbs `network` and `pwa`): the
  `Platform` port in `./contracts` with `has(capability)` and one facet per capability (network, notifications, scanner,
  file handling, share target, badge, share, haptics, install), where a call the target cannot honour resolves a typed
  refusal; the `PushTransport` and `CaptchaVerifier` ports; `Capability` and the configuration vocabulary;
  `DesktopConfig`, `PwaConfig` and `PushConfig` (keys `platform.desktop`, `platform.pwa`, `platform.push`) with their
  shipped schemas; memory drivers for the three ports; `WebPlatformDriver` and `WebPushTransportDriver` in `./browser`;
  the `Bridge` kind, `PickFolderBridge` and `ElectronPlatformDriver` in `./electron`; the Expo and self-hosted push
  transports in `./native`; `TurnstileCaptchaVerifierDriver` in `./worker`; the six service-worker handlers in `./sw`;
  `usePlatform`, `useCapability`, `useLaunchedFiles`, `usePushPermission` and `ScannerView` in `./react`; and
  `fakePlatform` in `./testing`.
- 90957bd: Breaking renames for unique public names (STA-1383): `@stackra/platform` `Capability` is `PlatformCapability` (iam's
  `Capability` is the permission capability), and the `@stackra/platform/contracts` port `PushTransport` (this device's
  push registration) is `PlatformPushTransport`, keyed `platform.PlatformPushTransport` (notifications' `PushTransport`
  is the server send). Drivers keep their names; importers in peripherals and navigation are updated.
- 6855121: Add the `./node` entry: `TurnstileCaptchaVerifierDriver`, the same class `./worker` exports, so a Node service (OS
  security-center, OS-366) binds the Turnstile `CaptchaVerifier` driver without importing the Worker entry. `./worker` is
  unchanged.
- d7ed271: Add `HomeWidgets` (STA-1539): the app publishes a glance (title, value, caption) that its `Glance` home-screen and
  Lock Screen widget shows from the shared app group; `ExpoHomeWidgetsDriver` writes it through expo-widgets, and
  `MemoryHomeWidgetsDriver` serves tests and the web. Add `AppShortcuts` for App Shortcuts and Siri intents (runs and
  donations) with `MemoryAppShortcutsDriver`; its Expo driver follows once expo-app-intents is catalogued.

### Patch Changes

- ae3d280: Add the `@stackra/config/contracts` entry and move the `SecretStore` port into it (one symbol, one entry): import it from
  `@stackra/config/contracts`; `@stackra/config` no longer exports it. Dependants import from the new entry.
- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- cc96d5d: `AppLockConfig$` reads a role override's `isEnabled` and `lockAfter` as exact optionals, so `AppLockOptions.roles`
  type-checks under `exactOptionalPropertyTypes` (STA-1537). The Live Activity messages name the config key
  `platform.live_activity` (STA-1539).
- d63f012: `appLockPolicy` takes the built `AppLockConfig` the container holds instead of `AppLockOptions`, so `AppLockGate`
  passes its configuration straight through.
- 1b4effa: `@stackra/platform`'s permission port is named `SystemPermissions` (key `platform.SystemPermissions`), beside
  `SystemAccessibility` and `SystemSettings`, so it no longer shares a name with `@stackra/devices`' `DevicePermissions`.
  Its drivers are `MemorySystemPermissionsDriver` and `ExpoSystemPermissionsDriver`; the card terminal and scale drivers
  take it as their permission parameter, and gen's host wiring defaults its `SystemPermissions` table.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [d156aa8]
- Updated dependencies [6dd5245]
- Updated dependencies [a289662]
- Updated dependencies [d72a734]
- Updated dependencies [2787c1e]
- Updated dependencies [20f3fe9]
- Updated dependencies [6919ebd]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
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
- Updated dependencies [37e1aa8]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [e01195a]
- Updated dependencies [2787c1e]
- Updated dependencies [950bb8b]
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/filesystem@0.1.0
  - @stackra/state@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
