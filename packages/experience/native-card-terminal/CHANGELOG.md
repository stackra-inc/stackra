# @stackra/native-card-terminal

## 0.39.0

### Patch Changes

- @stackra/payments@0.39.0
  - @stackra/peripherals@0.39.0
  - @stackra/platform@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/payments@0.38.0
  - @stackra/peripherals@0.38.0
  - @stackra/platform@0.38.0
  - @stackra/container@0.38.0

## 0.37.1

### Patch Changes

- @stackra/payments@0.37.1
  - @stackra/peripherals@0.37.1
  - @stackra/platform@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1

## 0.37.0

### Patch Changes

- 7d6999a: These members now ship expo 57.0.29, the last release below 57.0.30 (STA-1177): the native members as their `expo`
  peer, and the mobile template line as its `expo` dependency. pnpm's trust policy refused expo 57.0.30 and 57.0.31
  because their trust evidence changed, and the mobile catalog stays below 57.0.30 until that change is explained. An
  app on expo 57.0.30 sees a peer warning from the native members until it moves to 57.0.29.
- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e64aab5]
- Updated dependencies [7fe9113]
- Updated dependencies [007c81a]
- Updated dependencies [ea2d929]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/platform@0.37.0
  - @stackra/payments@0.37.0
  - @stackra/peripherals@0.37.0

## 0.36.1

### Patch Changes

- @stackra/payments@0.36.1
  - @stackra/peripherals@0.36.1
  - @stackra/platform@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1

## 0.36.0

### Patch Changes

- @stackra/payments@0.36.0
  - @stackra/peripherals@0.36.0
  - @stackra/platform@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/payments@0.35.0
  - @stackra/peripherals@0.35.0
  - @stackra/platform@0.35.0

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
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/contracts@0.34.0
  - @stackra/payments@0.34.0
  - @stackra/container@0.34.0
  - @stackra/peripherals@0.34.0
  - @stackra/platform@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/payments@0.33.1
  - @stackra/peripherals@0.33.1
  - @stackra/platform@0.33.1
  - @stackra/container@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/payments@0.33.0
  - @stackra/peripherals@0.33.0
  - @stackra/platform@0.33.0
  - @stackra/container@0.33.0

## 0.32.0

### Patch Changes

- @stackra/payments@0.32.0
  - @stackra/peripherals@0.32.0
  - @stackra/platform@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/payments@0.31.0
  - @stackra/peripherals@0.31.0
  - @stackra/platform@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/payments@0.30.0
  - @stackra/peripherals@0.30.0
  - @stackra/platform@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/payments@0.29.0
  - @stackra/peripherals@0.29.0
  - @stackra/platform@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/payments@0.28.0
  - @stackra/peripherals@0.28.0
  - @stackra/platform@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/payments@0.27.0
  - @stackra/peripherals@0.27.0
  - @stackra/platform@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/payments@0.26.0
  - @stackra/peripherals@0.26.0
  - @stackra/platform@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/payments@0.25.0
  - @stackra/peripherals@0.25.0
  - @stackra/platform@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/payments@0.24.0
  - @stackra/peripherals@0.24.0
  - @stackra/platform@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [9577871]
  - @stackra/payments@0.23.0
  - @stackra/peripherals@0.23.0
  - @stackra/platform@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [3a9a6be]
  - @stackra/payments@0.22.0
  - @stackra/peripherals@0.22.0
  - @stackra/platform@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/payments@0.21.0
  - @stackra/peripherals@0.21.0
  - @stackra/platform@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
  - @stackra/container@0.20.0
  - @stackra/payments@0.20.0
  - @stackra/peripherals@0.20.0
  - @stackra/platform@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/platform@0.19.0
  - @stackra/payments@0.19.0
  - @stackra/peripherals@0.19.0
  - @stackra/container@0.19.0

## 0.18.1

### Patch Changes

- @stackra/payments@0.18.1
  - @stackra/peripherals@0.18.1
  - @stackra/platform@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- @stackra/payments@0.18.0
  - @stackra/peripherals@0.18.0
  - @stackra/platform@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- @stackra/payments@0.17.2
  - @stackra/peripherals@0.17.2
  - @stackra/platform@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- Updated dependencies [0b917cf]
  - @stackra/payments@0.17.1
  - @stackra/peripherals@0.17.1
  - @stackra/platform@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- @stackra/payments@0.17.0
  - @stackra/peripherals@0.17.0
  - @stackra/platform@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- @stackra/payments@0.16.0
  - @stackra/peripherals@0.16.0
  - @stackra/platform@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/payments@0.15.0
  - @stackra/peripherals@0.15.0
  - @stackra/platform@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- @stackra/payments@0.14.4
  - @stackra/peripherals@0.14.4
  - @stackra/platform@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- @stackra/payments@0.14.3
  - @stackra/peripherals@0.14.3
  - @stackra/platform@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/payments@0.14.2
  - @stackra/peripherals@0.14.2
  - @stackra/platform@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/payments@0.14.1
  - @stackra/peripherals@0.14.1
  - @stackra/platform@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- @stackra/payments@0.14.0
  - @stackra/peripherals@0.14.0
  - @stackra/platform@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- @stackra/payments@0.13.0
  - @stackra/peripherals@0.13.0
  - @stackra/platform@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- @stackra/payments@0.12.0
  - @stackra/peripherals@0.12.0
  - @stackra/platform@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/payments@0.11.1
  - @stackra/peripherals@0.11.1
  - @stackra/platform@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- @stackra/payments@0.11.0
  - @stackra/peripherals@0.11.0
  - @stackra/platform@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/payments@0.10.0
  - @stackra/peripherals@0.10.0
  - @stackra/platform@0.10.0
  - @stackra/container@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/payments@0.9.0
  - @stackra/peripherals@0.9.0
  - @stackra/platform@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/payments@0.8.0
  - @stackra/peripherals@0.8.0
  - @stackra/platform@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/payments@0.7.1
  - @stackra/peripherals@0.7.1
  - @stackra/platform@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/payments@0.7.0
  - @stackra/peripherals@0.7.0
  - @stackra/platform@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/payments@0.6.1
  - @stackra/peripherals@0.6.1
  - @stackra/platform@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1

## 0.6.0

### Patch Changes

- @stackra/payments@0.6.0
  - @stackra/peripherals@0.6.0
  - @stackra/platform@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/payments@0.5.1
  - @stackra/peripherals@0.5.1
  - @stackra/platform@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- @stackra/payments@0.5.0
  - @stackra/peripherals@0.5.0
  - @stackra/platform@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [9c8d108]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [6659f80]
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/payments@0.4.0
  - @stackra/peripherals@0.4.0
  - @stackra/platform@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [4a6abd7]
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/payments@0.3.0
  - @stackra/peripherals@0.3.0
  - @stackra/platform@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
- Updated dependencies [3d18ae6]
- Updated dependencies [6f67da8]
  - @stackra/contracts@0.2.0
  - @stackra/platform@0.2.0
  - @stackra/payments@0.2.0
  - @stackra/peripherals@0.2.0
  - @stackra/container@0.2.0

## 0.1.0

### Minor Changes

- 284e596: `StripeTerminalCardTerminalDriver` and `NativeStripeTerminalBridgeDriver` take `@stackra/platform`'s
  `SystemPermissions` as their second constructor parameter and ask through it instead of the module: `pair` asks
  Bluetooth, then location, before discovery and refuses `permission_denied` on `bluetooth` when either is denied or
  blocked; `connectTapToPay` asks location and answers `location_permission_denied`. The module's own
  `requestPermissions` (and the iOS `LocationPermission` helper) is removed (STA-1532).
- 73a1385: Add `@stackra/native-card-terminal`: the `StackraCardTerminal` Expo module over Stripe Terminal's iOS and Android SDKs,
  the `stripe_terminal` `CardTerminal` driver for Bluetooth readers, the `native` `StripeTerminalBridge` driver for Tap to
  Pay, the `StripeTerminalServer` port through which connection tokens and the Stripe location come from the server, and
  the config plugin that adds the Bluetooth, location and NFC permissions and the Tap to Pay entitlement (ADR 0478,
  ADR 0479).

### Patch Changes

- 1b4effa: `@stackra/platform`'s permission port is named `SystemPermissions` (key `platform.SystemPermissions`), beside
  `SystemAccessibility` and `SystemSettings`, so it no longer shares a name with `@stackra/devices`' `DevicePermissions`.
  Its drivers are `MemorySystemPermissionsDriver` and `ExpoSystemPermissionsDriver`; the card terminal and scale drivers
  take it as their permission parameter, and gen's host wiring defaults its `SystemPermissions` table.
- Updated dependencies [ae3d280]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [9277eeb]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [65f5ac1]
- Updated dependencies [03496b5]
- Updated dependencies [830ea4a]
- Updated dependencies [dfa989f]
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
- Updated dependencies [4829f13]
- Updated dependencies [30a33ab]
- Updated dependencies [e49d5c7]
- Updated dependencies [d52cd20]
- Updated dependencies [4c2a776]
- Updated dependencies [d18a6bf]
- Updated dependencies [f95818c]
- Updated dependencies [b523b59]
- Updated dependencies [b58ebce]
- Updated dependencies [e49d5c7]
- Updated dependencies [2c2beca]
- Updated dependencies [5c266dc]
- Updated dependencies [c402bab]
- Updated dependencies [2787c1e]
- Updated dependencies [c968ffd]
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
- Updated dependencies [cfaa96b]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [fc51f13]
- Updated dependencies [d19a3d5]
  - @stackra/platform@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/peripherals@0.1.0
  - @stackra/payments@0.1.0

Written by Changesets on release; never edited by hand.
