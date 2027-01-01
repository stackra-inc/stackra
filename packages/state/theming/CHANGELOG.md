# @stackra/theming

## 0.39.0

### Patch Changes

- @stackra/assets@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/tokens@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/assets@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- @stackra/assets@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/tokens@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
  - @stackra/ui@0.37.0
  - @stackra/tokens@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/assets@0.37.0
  - @stackra/storage@0.37.0

## 0.36.1

### Patch Changes

- @stackra/assets@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/tokens@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/assets@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/tokens@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/container@0.35.0
  - @stackra/assets@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/tokens@0.35.0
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
- Updated dependencies [a58031a]
- Updated dependencies [dcd828c]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/tokens@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/assets@0.34.0
  - @stackra/container@0.34.0
  - @stackra/storage@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/assets@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/tokens@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [22493bf]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/assets@0.33.0
  - @stackra/tokens@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Minor Changes

- 245069e: The theming kit's first blocks (ADR 0504). `AppearanceToggle` in `@stackra/theming/react` picks the colour scheme
  (the schemes `ThemingConfig` offers) through `useColorScheme`: as segments, as a dark-mode switch or as a menu behind a
  button for a site header, with an optional controlled `value` and `onChange`. `BrandLogo`, in `@stackra/theming/react`
  and `@stackra/theming/native`, draws the theme's own logo through the container's `AssetLibrary`, or the host's logo
  for the scheme on screen, with a fallback while there is none. Every word comes from the host. The showcase lists both
  under Blocks.

### Patch Changes

- Updated dependencies [9ddce28]
- Updated dependencies [54db249]
  - @stackra/config@0.32.0
  - @stackra/ui@0.32.0
  - @stackra/assets@0.32.0
  - @stackra/tokens@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [7179d1a]
  - @stackra/ui@0.31.0
  - @stackra/assets@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/tokens@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85cd1b5]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d3c8b27]
- Updated dependencies [d3c8b27]
- Updated dependencies [d3c8b27]
  - @stackra/ui@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/tokens@0.30.0
  - @stackra/assets@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/assets@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/tokens@0.29.0
  - @stackra/ui@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/assets@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/tokens@0.28.0
  - @stackra/ui@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/assets@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/tokens@0.27.0
  - @stackra/ui@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [e5da198]
  - @stackra/ui@0.26.0
  - @stackra/assets@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/tokens@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/assets@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/tokens@0.25.0
  - @stackra/ui@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/assets@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/tokens@0.24.0
  - @stackra/ui@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [6edeee4]
- Updated dependencies [dee48f0]
  - @stackra/ui@0.23.0
  - @stackra/assets@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/tokens@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/assets@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/tokens@0.22.0
  - @stackra/ui@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/assets@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/ui@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/tokens@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/assets@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/tokens@0.20.0
  - @stackra/ui@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/assets@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/ui@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/tokens@0.19.0

## 0.18.1

### Patch Changes

- @stackra/assets@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/tokens@0.18.1
  - @stackra/ui@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/assets@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/tokens@0.18.0
  - @stackra/ui@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/assets@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/tokens@0.17.2
  - @stackra/ui@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/assets@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/tokens@0.17.1
  - @stackra/ui@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/assets@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/tokens@0.17.0
  - @stackra/ui@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/tokens@0.16.0
  - @stackra/ui@0.16.0
  - @stackra/config@0.16.0
  - @stackra/assets@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/assets@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/tokens@0.15.0
  - @stackra/ui@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/assets@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/tokens@0.14.4
  - @stackra/ui@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/assets@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/tokens@0.14.3
  - @stackra/ui@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/assets@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/tokens@0.14.2
  - @stackra/ui@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/assets@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/tokens@0.14.1
  - @stackra/ui@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/assets@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/tokens@0.14.0
  - @stackra/ui@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/assets@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/tokens@0.13.0
  - @stackra/ui@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/assets@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/tokens@0.12.0
  - @stackra/ui@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/assets@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/tokens@0.11.1
  - @stackra/ui@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/assets@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/tokens@0.11.0
  - @stackra/ui@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/assets@0.10.0
  - @stackra/tokens@0.10.0
  - @stackra/ui@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [e8cb518]
- Updated dependencies [681d01a]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/tokens@0.9.0
  - @stackra/ui@0.9.0
  - @stackra/container@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0
  - @stackra/assets@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/assets@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/tokens@0.8.0
  - @stackra/ui@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/assets@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/tokens@0.7.1
  - @stackra/ui@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/assets@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/tokens@0.7.0
  - @stackra/ui@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/assets@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/tokens@0.6.1
  - @stackra/ui@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [ef62362]
- Updated dependencies [d53d9d3]
- Updated dependencies [712fb89]
  - @stackra/tokens@0.6.0
  - @stackra/ui@0.6.0
  - @stackra/assets@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/assets@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/tokens@0.5.1
  - @stackra/ui@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [d7f72d3]
  - @stackra/ui@0.5.0
  - @stackra/assets@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/tokens@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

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
- Updated dependencies [149ca06]
- Updated dependencies [1567384]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/ui@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/tokens@0.4.0
  - @stackra/config@0.4.0
  - @stackra/assets@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [895a526]
- Updated dependencies [9ed272a]
- Updated dependencies [6484453]
  - @stackra/assets@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/tokens@0.3.0
  - @stackra/ui@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
- Updated dependencies [c4f295e]
  - @stackra/contracts@0.2.0
  - @stackra/ui@0.2.0
  - @stackra/assets@0.2.0
  - @stackra/tokens@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- 1271b88: A native app follows the phone's accessibility settings and text size (STA-1535). `@stackra/theming` adds the
  `SystemAccessibility` port (reduce motion, bold text, high contrast, font scale) with `memory`, `browser`
  (`prefers-reduced-motion`, `prefers-contrast`) and `accessibility-info` (React Native `AccessibilityInfo`) drivers,
  `DEFAULT_ACCESSIBILITY_SETTINGS`, the read-only `useAccessibility()` hook, and `ThemingConfig.maxFontScale`, an optional
  cap on the device's text size for dense screens. `@stackra/ui`'s native `DesignSystemProvider` takes `maxFontScale` and
  passes it to HeroUI Native's text and text-input scaling, which stays on.
- 2787c1e: Add `@stackra/theming`, the colour scheme and the look of a member. `ThemingConfig` (`theming`) with its shipped
  schema `ThemingConfig$` holds the theme by name, the logo source (an asset key or entry), the schemes on offer and the
  first one, the theme colour and splash background per scheme, self-hosted fonts and the tenant colour switch, with
  defaults from the `stackra` theme of `@stackra/tokens`. `ColorSchemeService` keeps the user's choice in the `prefs`
  storage area, resolves `system` through the new `SystemColorScheme` port (`./contracts`) and notifies on change; its
  drivers are `MemorySystemColorSchemeDriver` (`.`), `BrowserSystemColorSchemeDriver` (`./browser`) and
  `AppearanceSystemColorSchemeDriver` (`./native`). `useColorScheme` (`./react`) returns `{ scheme, resolved, setScheme }`
  on web and native and never mismatches on hydration. `ColorScheme` is re-exported from `@stackra/ui/contracts`.
  `fakeColorScheme` (`./testing`) seeds a real service for tests, and English and Arabic labels ship for the scheme names.

### Patch Changes

- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [0061a8e]
- Updated dependencies [2787c1e]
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
- Updated dependencies [dfa0c6a]
- Updated dependencies [dfa0c6a]
- Updated dependencies [9277eeb]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [d8ea8c2]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [57f55b7]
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
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [1271b88]
- Updated dependencies [e99b97a]
- Updated dependencies [d44e69c]
- Updated dependencies [5c23791]
- Updated dependencies [12fe727]
- Updated dependencies [d82cd1a]
- Updated dependencies [3a7615d]
- Updated dependencies [3f61d95]
- Updated dependencies [f04fec9]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [897ef24]
- Updated dependencies [9fa447e]
- Updated dependencies [5ae6115]
- Updated dependencies [d41fc93]
- Updated dependencies [9fa447e]
- Updated dependencies [d44e69c]
- Updated dependencies [9fa447e]
- Updated dependencies [b58ebce]
- Updated dependencies [3f2898c]
- Updated dependencies [9fa447e]
- Updated dependencies [69e90f1]
- Updated dependencies [9fa447e]
- Updated dependencies [1c29328]
- Updated dependencies [57f55b7]
- Updated dependencies [2e21e6a]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [e193feb]
- Updated dependencies [65da65c]
- Updated dependencies [65da65c]
- Updated dependencies [69e90f1]
- Updated dependencies [3f2898c]
- Updated dependencies [69e90f1]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/assets@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/tokens@0.1.0
  - @stackra/ui@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
