# @stackra/builder

## 0.39.0

### Patch Changes

- @stackra/rules@0.39.0
  - @stackra/collaboration@0.39.0
  - @stackra/experience@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/workflow@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/rules@0.38.0
  - @stackra/experience@0.38.0
  - @stackra/collaboration@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/workflow@0.38.0

## 0.37.1

### Patch Changes

- @stackra/rules@0.37.1
  - @stackra/collaboration@0.37.1
  - @stackra/experience@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/workflow@0.37.1

## 0.37.0

### Patch Changes

- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/collaboration@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/rules@0.37.0
  - @stackra/workflow@0.37.0
  - @stackra/experience@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/rules@0.36.1
  - @stackra/collaboration@0.36.1
  - @stackra/experience@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/workflow@0.36.1

## 0.36.0

### Patch Changes

- @stackra/workflow@0.36.0
  - @stackra/collaboration@0.36.0
  - @stackra/rules@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/experience@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/contracts@0.35.0
  - @stackra/workflow@0.35.0
  - @stackra/container@0.35.0
  - @stackra/rules@0.35.0
  - @stackra/collaboration@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/experience@0.35.0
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
- Updated dependencies [e4c3068]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [80130cb]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/collaboration@0.34.0
  - @stackra/container@0.34.0
  - @stackra/experience@0.34.0
  - @stackra/rules@0.34.0
  - @stackra/workflow@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/rules@0.33.1
  - @stackra/collaboration@0.33.1
  - @stackra/workflow@0.33.1
  - @stackra/experience@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [628b60d]
- Updated dependencies [93d63bb]
- Updated dependencies [44ca288]
  - @stackra/contracts@0.33.0
  - @stackra/rules@0.33.0
  - @stackra/collaboration@0.33.0
  - @stackra/workflow@0.33.0
  - @stackra/experience@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [918c766]
  - @stackra/workflow@0.32.0
  - @stackra/collaboration@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/rules@0.32.0
  - @stackra/experience@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [137a7f9]
  - @stackra/workflow@0.31.0
  - @stackra/rules@0.31.0
  - @stackra/collaboration@0.31.0
  - @stackra/experience@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0bf0a7f]
- Updated dependencies [0394e56]
- Updated dependencies [2307506]
- Updated dependencies [d3c8b27]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d3c8b27]
- Updated dependencies [d5a7d0a]
  - @stackra/contracts@0.30.0
  - @stackra/collaboration@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/experience@0.30.0
  - @stackra/workflow@0.30.0
  - @stackra/container@0.30.0
  - @stackra/rules@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
- Updated dependencies [9eb3427]
  - @stackra/container@0.29.0
  - @stackra/workflow@0.29.0
  - @stackra/rules@0.29.0
  - @stackra/collaboration@0.29.0
  - @stackra/experience@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/rules@0.28.0
  - @stackra/collaboration@0.28.0
  - @stackra/workflow@0.28.0
  - @stackra/experience@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [5119f3c]
  - @stackra/workflow@0.27.0
  - @stackra/rules@0.27.0
  - @stackra/collaboration@0.27.0
  - @stackra/experience@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [9b02a7c]
- Updated dependencies [0341ef1]
  - @stackra/collaboration@0.26.0
  - @stackra/workflow@0.26.0
  - @stackra/rules@0.26.0
  - @stackra/experience@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies [1d7bbc1]
- Updated dependencies [fe19ac7]
- Updated dependencies [ec5272e]
  - @stackra/rules@0.25.0
  - @stackra/collaboration@0.25.0
  - @stackra/workflow@0.25.0
  - @stackra/experience@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [2df7162]
  - @stackra/rules@0.24.0
  - @stackra/workflow@0.24.0
  - @stackra/collaboration@0.24.0
  - @stackra/experience@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [12f4836]
  - @stackra/rules@0.23.0
  - @stackra/collaboration@0.23.0
  - @stackra/workflow@0.23.0
  - @stackra/experience@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/rules@0.22.0
  - @stackra/collaboration@0.22.0
  - @stackra/workflow@0.22.0
  - @stackra/experience@0.22.0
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
  - @stackra/rules@0.21.0
  - @stackra/collaboration@0.21.0
  - @stackra/experience@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/workflow@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
- Updated dependencies [6623da1]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/workflow@0.20.0
  - @stackra/rules@0.20.0
  - @stackra/collaboration@0.20.0
  - @stackra/experience@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [bac874e]
- Updated dependencies [0e0de4f]
- Updated dependencies [d76d1ed]
- Updated dependencies [6ec440d]
- Updated dependencies [3833180]
  - @stackra/contracts@0.19.0
  - @stackra/workflow@0.19.0
  - @stackra/collaboration@0.19.0
  - @stackra/rules@0.19.0
  - @stackra/experience@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/rules@0.18.1
  - @stackra/workflow@0.18.1
  - @stackra/collaboration@0.18.1
  - @stackra/experience@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/rules@0.18.0
  - @stackra/workflow@0.18.0
  - @stackra/collaboration@0.18.0
  - @stackra/experience@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/rules@0.17.2
  - @stackra/workflow@0.17.2
  - @stackra/collaboration@0.17.2
  - @stackra/experience@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/rules@0.17.1
  - @stackra/workflow@0.17.1
  - @stackra/collaboration@0.17.1
  - @stackra/experience@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/rules@0.17.0
  - @stackra/collaboration@0.17.0
  - @stackra/experience@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/workflow@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/rules@0.16.0
  - @stackra/collaboration@0.16.0
  - @stackra/experience@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/workflow@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/experience@0.15.0
  - @stackra/collaboration@0.15.0
  - @stackra/workflow@0.15.0
  - @stackra/rules@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/rules@0.14.4
  - @stackra/experience@0.14.4
  - @stackra/workflow@0.14.4
  - @stackra/collaboration@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/rules@0.14.3
  - @stackra/collaboration@0.14.3
  - @stackra/experience@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/workflow@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/rules@0.14.2
  - @stackra/collaboration@0.14.2
  - @stackra/experience@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/workflow@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/rules@0.14.1
  - @stackra/collaboration@0.14.1
  - @stackra/experience@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/workflow@0.14.1

## 0.14.0

### Patch Changes

- @stackra/rules@0.14.0
  - @stackra/collaboration@0.14.0
  - @stackra/experience@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/workflow@0.14.0

## 0.13.0

### Patch Changes

- @stackra/rules@0.13.0
  - @stackra/collaboration@0.13.0
  - @stackra/experience@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/workflow@0.13.0

## 0.12.0

### Patch Changes

- @stackra/rules@0.12.0
  - @stackra/collaboration@0.12.0
  - @stackra/experience@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/workflow@0.12.0

## 0.11.1

### Patch Changes

- @stackra/rules@0.11.1
  - @stackra/collaboration@0.11.1
  - @stackra/experience@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/workflow@0.11.1

## 0.11.0

### Patch Changes

- @stackra/rules@0.11.0
  - @stackra/collaboration@0.11.0
  - @stackra/experience@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/workflow@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/collaboration@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/workflow@0.10.0
  - @stackra/rules@0.10.0
  - @stackra/experience@0.10.0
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
  - @stackra/rules@0.9.0
  - @stackra/collaboration@0.9.0
  - @stackra/experience@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/workflow@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/rules@0.8.0
  - @stackra/collaboration@0.8.0
  - @stackra/workflow@0.8.0
  - @stackra/experience@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/rules@0.7.1
  - @stackra/workflow@0.7.1
  - @stackra/collaboration@0.7.1
  - @stackra/experience@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/collaboration@0.7.0
  - @stackra/experience@0.7.0
  - @stackra/rules@0.7.0
  - @stackra/workflow@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/rules@0.6.1
  - @stackra/collaboration@0.6.1
  - @stackra/experience@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/workflow@0.6.1

## 0.6.0

### Patch Changes

- @stackra/rules@0.6.0
  - @stackra/collaboration@0.6.0
  - @stackra/workflow@0.6.0
  - @stackra/experience@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/rules@0.5.1
  - @stackra/collaboration@0.5.1
  - @stackra/workflow@0.5.1
  - @stackra/experience@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/rules@0.5.0
  - @stackra/experience@0.5.0
  - @stackra/workflow@0.5.0
  - @stackra/collaboration@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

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
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [36dbd49]
  - @stackra/validation@0.4.0
  - @stackra/rules@0.4.0
  - @stackra/collaboration@0.4.0
  - @stackra/workflow@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/experience@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [4a6abd7]
- Updated dependencies [a60f4e9]
  - @stackra/collaboration@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/experience@0.3.0
  - @stackra/rules@0.3.0
  - @stackra/validation@0.3.0
  - @stackra/workflow@0.3.0

## 0.2.0

### Patch Changes

- 7b8a004: Fixes two bugs that broke consumers of 0.1.0 outside this repository:
  
  - `@stackra/oxlint-config` loaded its JS plugins by monorepo-relative source paths, so `oxlint` failed with "Failed to
    load JS plugin" in every other repository. `base.jsonc` now loads them through two shipped loaders
    (`src/plugins/*.mjs`). Each one imports the plugin's source inside this repository and the published package
    (`@stackra/coding-standard`, `@stackra/feature-flags/lint`) everywhere else. Both packages are peers.
  - `@stackra/builder/react` and `@stackra/collaboration/react` import `yjs`, but declared it as an optional peer, so a
    consumer without it failed with "Cannot find package 'yjs'". `yjs` is now a required peer.
- Updated dependencies [7b8a004]
- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/collaboration@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/rules@0.2.0
  - @stackra/workflow@0.2.0
  - @stackra/experience@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 791a8bd: Add the form document kind (`FormFieldType`, `FormDocument$`, `checkForm`, `formProblems`, `visibleFields`,
  `formAnswersSchema`, `FormInvalidError`) with `@stackra/rules` conditions, and the `DocumentEditor` kernel with
  `useDocumentEditor` and `automationProblems` for the automation and form editors (STA-843, STA-773, ADR 0426).
- b58ebce: Add the block inspector of ADR 0270 decision 4: `inspectorFieldsOf(schema)` turns a block's zod props schema into
  field descriptors (key, label, kind of text, number, boolean, enum, money or localized, required, options), and
  `useInspector(editor)` in `./react` returns the selected block's descriptors and values with a `set(key, value)` that
  goes through the editor's set-prop change, so undo works. `Editor` gains `blockClass(key)`, and `zod` moves from a dev
  dependency to a dependency.
- 8a6ae31: `Editor` takes an optional document `kind` and a reviewed `BlockKit`: `palette()` and `allows(key)` offer only the
  blocks that fit both, `insert` refuses others with `BlockNotAllowedError`, and `problems()` reports
  `block_not_allowed`, so form, email-template, print-document and partner theme-section surfaces share the kernel.
- 2787c1e: Add `@stackra/builder`, the one editor kernel for every builder document kind: block-instance documents, undoable insert, move, remove and set-prop changes, selection, a check against the registered blocks, and Yjs co-editing through `@stackra/collaboration`.
- 3da2dcc: Unique form names (STA-1383). The two form models are different things (a tenant-built form a respondent fills, and
  an admin resource form), so they keep separate shapes with separate names. Breaking renames:
  
  - `@stackra/builder`: the form document types `FormField` and `FormStep` are `FormDocumentField` and
    `FormDocumentStep` (its `visibleFields`, the respondent's conditional fields, keeps its name).
  - `@stackra/panel`: `visibleFields(fields, mode)` is `fieldsForMode(fields, mode)` (`FormField` and `FormStep`, the
    resource form builders, keep their names).

### Patch Changes

- 903c2a5: Node renderer of studio documents (STA-1019, batch stackra-29). experience: new `./server` entry, the node renderer of studio documents. `renderEmailTemplate` draws an email
  template (email-safe blocks only) to HTML and a plain-text part; `renderPrintDocument` draws a print document and
  prints it to PDF through `@stackra/documents`' `PdfEngine`; `renderServerHtml` is the shared page render. Each checks
  the document against its kind first and throws `UnknownBlockError` or `InvalidDocumentError` before drawing. New
  types `ServerBlock`, `ServerBlockContext`, `ServerRenderOptions`, `PrintRenderOptions`, `RenderedEmail`,
  `RenderedPrint`. New dependency `@stackra/documents` (`./contracts` only; no cycle). builder: docs only, pointing previews and sends at `@stackra/experience/server`.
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
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [f7ae9dc]
- Updated dependencies [6579d24]
- Updated dependencies [2787c1e]
- Updated dependencies [6d0152d]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [e8ab3ca]
- Updated dependencies [2787c1e]
- Updated dependencies [903c2a5]
- Updated dependencies [a57a0df]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [914465a]
- Updated dependencies [9310c51]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [9fc14fd]
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [f7a2d36]
- Updated dependencies [67aa168]
- Updated dependencies [0a96532]
- Updated dependencies [49c3553]
- Updated dependencies [c21a223]
- Updated dependencies [2787c1e]
- Updated dependencies [ca44233]
- Updated dependencies [fd13f0e]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
- Updated dependencies [ad2a950]
- Updated dependencies [fc44266]
- Updated dependencies [2787c1e]
- Updated dependencies [7441e28]
- Updated dependencies [eb2572b]
  - @stackra/collaboration@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/experience@0.1.0
  - @stackra/validation@0.1.0
  - @stackra/workflow@0.1.0
  - @stackra/rules@0.1.0

Written by Changesets on release; never edited by hand.
