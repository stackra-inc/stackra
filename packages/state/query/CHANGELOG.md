# @stackra/query

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/platform@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/devices@0.39.0
  - @stackra/realtime@0.39.0
  - @stackra/settings@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/settings@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/platform@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/devices@0.38.0
  - @stackra/realtime@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/platform@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/devices@0.37.1
  - @stackra/realtime@0.37.1
  - @stackra/settings@0.37.1

## 0.37.0

### Patch Changes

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
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [007c81a]
- Updated dependencies [ea2d929]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [ff37f93]
- Updated dependencies [57cf299]
  - @stackra/actions@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/settings@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/platform@0.37.0
  - @stackra/realtime@0.37.0
  - @stackra/devices@0.37.0
  - @stackra/storage@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/platform@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/devices@0.36.1
  - @stackra/realtime@0.36.1
  - @stackra/settings@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/devices@0.36.0
  - @stackra/settings@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/platform@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/realtime@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a9ec0c3]
- Updated dependencies [a1f251b]
- Updated dependencies [18a1acf]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/realtime@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/devices@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/platform@0.35.0
  - @stackra/errors@0.35.0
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
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [fd33bf4]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0
  - @stackra/devices@0.34.0
  - @stackra/platform@0.34.0
  - @stackra/realtime@0.34.0
  - @stackra/settings@0.34.0
  - @stackra/storage@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/settings@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/platform@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/devices@0.33.1
  - @stackra/realtime@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [628b60d]
- Updated dependencies [ad4e5bf]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/actions@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/settings@0.33.0
  - @stackra/devices@0.33.0
  - @stackra/platform@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/realtime@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/platform@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/devices@0.32.0
  - @stackra/realtime@0.32.0
  - @stackra/settings@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
- Updated dependencies [0f05f60]
  - @stackra/actions@0.31.0
  - @stackra/settings@0.31.0
  - @stackra/devices@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/platform@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0
  - @stackra/realtime@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0bf0a7f]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [c8e7592]
- Updated dependencies [11def65]
- Updated dependencies [d5a7d0a]
  - @stackra/actions@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/realtime@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/settings@0.30.0
  - @stackra/container@0.30.0
  - @stackra/devices@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/platform@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [1b727b9]
- Updated dependencies [b26036e]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/settings@0.29.0
  - @stackra/devices@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/platform@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/realtime@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/devices@0.28.0
  - @stackra/settings@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/platform@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0
  - @stackra/realtime@0.28.0

## 0.27.0

### Patch Changes

- @stackra/settings@0.27.0
  - @stackra/devices@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/platform@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0
  - @stackra/realtime@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [9b02a7c]
- Updated dependencies [9cee75d]
  - @stackra/devices@0.26.0
  - @stackra/actions@0.26.0
  - @stackra/settings@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/platform@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0
  - @stackra/realtime@0.26.0

## 0.25.0

### Patch Changes

- @stackra/settings@0.25.0
  - @stackra/devices@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/platform@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0
  - @stackra/realtime@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
  - @stackra/actions@0.24.0
  - @stackra/devices@0.24.0
  - @stackra/settings@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/platform@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0
  - @stackra/realtime@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [a42a80c]
- Updated dependencies [fb6e2b3]
  - @stackra/actions@0.23.0
  - @stackra/settings@0.23.0
  - @stackra/devices@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/platform@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0
  - @stackra/realtime@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [786848c]
  - @stackra/actions@0.22.0
  - @stackra/settings@0.22.0
  - @stackra/devices@0.22.0
  - @stackra/realtime@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/platform@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/platform@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/devices@0.21.0
  - @stackra/realtime@0.21.0
  - @stackra/settings@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/devices@0.20.0
  - @stackra/settings@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/platform@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/realtime@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [e0298ce]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
  - @stackra/contracts@0.19.0
  - @stackra/actions@0.19.0
  - @stackra/config@0.19.0
  - @stackra/platform@0.19.0
  - @stackra/devices@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/realtime@0.19.0
  - @stackra/settings@0.19.0

## 0.18.1

### Patch Changes

- @stackra/devices@0.18.1
  - @stackra/actions@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/platform@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/realtime@0.18.1
  - @stackra/settings@0.18.1

## 0.18.0

### Patch Changes

- @stackra/devices@0.18.0
  - @stackra/actions@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/platform@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/realtime@0.18.0
  - @stackra/settings@0.18.0

## 0.17.2

### Patch Changes

- @stackra/devices@0.17.2
  - @stackra/actions@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/platform@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/realtime@0.17.2
  - @stackra/settings@0.17.2

## 0.17.1

### Patch Changes

- @stackra/settings@0.17.1
  - @stackra/devices@0.17.1
  - @stackra/actions@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/platform@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/realtime@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/platform@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/devices@0.17.0
  - @stackra/realtime@0.17.0
  - @stackra/settings@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [c6e4715]
- Updated dependencies [5bf8ad3]
  - @stackra/settings@0.16.0
  - @stackra/validation@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/platform@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/devices@0.16.0
  - @stackra/realtime@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/devices@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/platform@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/realtime@0.15.0
  - @stackra/settings@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [6406843]
- Updated dependencies [cc150d2]
  - @stackra/settings@0.14.4
  - @stackra/devices@0.14.4
  - @stackra/actions@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/platform@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/realtime@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/platform@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/devices@0.14.3
  - @stackra/realtime@0.14.3
  - @stackra/settings@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/platform@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/devices@0.14.2
  - @stackra/realtime@0.14.2
  - @stackra/settings@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/platform@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/devices@0.14.1
  - @stackra/realtime@0.14.1
  - @stackra/settings@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/platform@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/devices@0.14.0
  - @stackra/realtime@0.14.0
  - @stackra/settings@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/platform@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/devices@0.13.0
  - @stackra/realtime@0.13.0
  - @stackra/settings@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/platform@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/devices@0.12.0
  - @stackra/realtime@0.12.0
  - @stackra/settings@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/platform@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/devices@0.11.1
  - @stackra/realtime@0.11.1
  - @stackra/settings@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/platform@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/devices@0.11.0
  - @stackra/realtime@0.11.0
  - @stackra/settings@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/platform@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/devices@0.10.0
  - @stackra/realtime@0.10.0
  - @stackra/settings@0.10.0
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
  - @stackra/actions@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/platform@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/devices@0.9.0
  - @stackra/realtime@0.9.0
  - @stackra/settings@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/settings@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/platform@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/devices@0.8.0
  - @stackra/realtime@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/devices@0.7.1
  - @stackra/actions@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/platform@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/realtime@0.7.1
  - @stackra/settings@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [1f5bf76]
  - @stackra/settings@0.7.0
  - @stackra/devices@0.7.0
  - @stackra/actions@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/platform@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/realtime@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/platform@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/devices@0.6.1
  - @stackra/realtime@0.6.1
  - @stackra/settings@0.6.1

## 0.6.0

### Patch Changes

- @stackra/settings@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/platform@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0
  - @stackra/devices@0.6.0
  - @stackra/realtime@0.6.0

## 0.5.1

### Patch Changes

- @stackra/settings@0.5.1
  - @stackra/devices@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/platform@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1
  - @stackra/realtime@0.5.1

## 0.5.0

### Patch Changes

- @stackra/settings@0.5.0
  - @stackra/devices@0.5.0
  - @stackra/actions@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/platform@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/realtime@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [71b37fc]
- Updated dependencies [7a94bc4]
- Updated dependencies [a7eaed4]
- Updated dependencies [a8c358a]
- Updated dependencies [0b660e0]
- Updated dependencies [0b660e0]
- Updated dependencies [3ce01cf]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [83c3147]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [5fc0db7]
- Updated dependencies [36dbd49]
- Updated dependencies [9574c22]
- Updated dependencies [f490040]
- Updated dependencies [2f5ab1e]
- Updated dependencies [dbb60dc]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/settings@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/devices@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/platform@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/realtime@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [a60f4e9]
- Updated dependencies [c4443b5]
- Updated dependencies [b00096a]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/actions@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/devices@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/platform@0.3.0
  - @stackra/realtime@0.3.0
  - @stackra/settings@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
- Updated dependencies [3d18ae6]
- Updated dependencies [6f67da8]
  - @stackra/actions@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/platform@0.2.0
  - @stackra/devices@0.2.0
  - @stackra/settings@0.2.0
  - @stackra/realtime@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- e7a388a: Add the dev-only `./devtools` entry: `defineQueryDevtools(kit, cache, queue)` defines the `query.cache` devtools tab
  (cached queries by versioned key, no input or data) and the sensitive `query.mutations` tab (the offline queue's
  pending calls and conflicts) (stackra-208, ADR 0246, ADR 0461).
- 2787c1e: Add `@stackra/query`, server state on the client: a TanStack Query cache refetched live on its queries' invalidation events, an offline mutation queue that replays in per-device order with the Idempotency-Key minted at queue time, refuses a capped action with the pipeline's `offline_cap_reached` and turns refusals into conflict records, bounded replicas refreshed by change cursor that `useReplica` reads with their "as of" time, an `OfflineLock` that wipes and locks a revoked or long-offline device, payloads sealed at rest, `offlineMap`, `QueryConfig` with its shipped schema, `QuerySettings`, `useMutationQueue` and `fakeQueue`.
- 6912039: Replicas follow the phone's power and data saving (STA-1536): while `SystemSettings` reports Low Power Mode or an
  expensive connection, `ReplicaStore`'s background refreshes wait and run once it stops; an explicit `refresh` still runs.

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
- 2d7233c: `OfflineCap` is now @stackra/actions' type, which declares `amountField`, and `OfflineEntry` inherits `cap` from
  `OfflineOptions`.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [f81699d]
- Updated dependencies [f7fb4ad]
- Updated dependencies [e7a388a]
- Updated dependencies [68dd2a5]
- Updated dependencies [e0f2fc8]
- Updated dependencies [2787c1e]
- Updated dependencies [df3f38b]
- Updated dependencies [4413118]
- Updated dependencies [a6ec591]
- Updated dependencies [38fb3e2]
- Updated dependencies [bc4acfc]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [99665bb]
- Updated dependencies [8ead1a8]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [e7ee0a4]
- Updated dependencies [a701ccb]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [505ae77]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [9277eeb]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [3a94a6e]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [9fc14fd]
- Updated dependencies [de4d77d]
- Updated dependencies [cc96d5d]
- Updated dependencies [d63f012]
- Updated dependencies [072dc7e]
- Updated dependencies [b58ebce]
- Updated dependencies [1723c05]
- Updated dependencies [d15a219]
- Updated dependencies [8ce76e9]
- Updated dependencies [c46f32f]
- Updated dependencies [2c2beca]
- Updated dependencies [9e63234]
- Updated dependencies [04a0f8c]
- Updated dependencies [544b42d]
- Updated dependencies [2787c1e]
- Updated dependencies [90957bd]
- Updated dependencies [1b4effa]
- Updated dependencies [6855121]
- Updated dependencies [d7ed271]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b2607b5]
- Updated dependencies [d72a734]
- Updated dependencies [2787c1e]
- Updated dependencies [6d0152d]
- Updated dependencies [b163445]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [62a97c0]
- Updated dependencies [56dde43]
- Updated dependencies [786f390]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [69363bf]
- Updated dependencies [9759078]
- Updated dependencies [47554e7]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/config@0.1.0
  - @stackra/platform@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/devices@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/realtime@0.1.0
  - @stackra/settings@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
