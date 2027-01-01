# @stackra/infra-identity

## 0.39.0

### Patch Changes

- Updated dependencies [eb5fe8b]
  - @stackra/runway@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [9e9d8eb]
- Updated dependencies [7b479cf]
  - @stackra/runway@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/runway@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Patch Changes

- dff2483: `stackra runway identity <plan|apply> <environment>` bootstraps the identity provider (self-hosted ZITADEL) from the
  root runway's `providers.zitadel.bootstrap` block (STA-3856, gap G2 of the identity staging plan).
  
  - `apply`, in a proved CI job, finds or creates the organisation and the project, each OIDC app (a `bff` is a
    confidential web client with a client secret, a `native` app a PKCE client), the admin machine user with its instance
    roles (`org_manager` by default) and personal access token, and the auth-events Actions v2 target with its event
    executions. A second run issues nothing; drifted callbacks and the events endpoint are brought in line, and an admin
    token that expires within 30 days is renewed. `--rotate` issues every secret again.
  - Every value the IdP issues goes into the vault by name, never into a log: the project id as
    `STACKRA_BEARER_AUDIENCE`, the client secret as `IDENTITY_BFF_CLIENT_SECRET`, the admin token as
    `IDENTITY_IDP_ADMIN_TOKEN` and the signing key as `IDENTITY_IDP_EVENTS_SIGNING_KEY` (each name can be changed). It is
    written to every `vault` location of the environments the instance serves. A consumer product's location lists only
    the names it needs, so a consuming product gets its copies in the same run. `--write` replaces the instance's
    `ref:identity.projectId.<instance>` values in `runway.yaml` with the project id.
  - The bootstrap token is read from `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`, and the vault through the `infisical` driver.
  - New exports: the `IdentityProviderAdmin` port, `identityApplyPlan`, `IDENTITY_BOOTSTRAP_SETTINGS` and the types
    `IdentityApplyPlan`, `IdentityAppSpec`, `IdentityAppLive` and `IdentityEventsSpec` from `@stackra/runway`; and
    `applyIdentity` (the stage `stackra runway up` calls), `writeIdentityAudience`, `ZitadelIdentityProviderAdminDriver`,
    `MemoryIdentityProviderAdminDriver` and the types `ApplyIdentityOptions` and `IdentityApplyOutcome` from
    `@stackra/runway/node`.
  - `@stackra/infra-identity` lets the `bootstrap` block through `providers.zitadel` unchecked.
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [dac959f]
- Updated dependencies [c9b8037]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [79db420]
- Updated dependencies [11ecbb1]
- Updated dependencies [7345f08]
- Updated dependencies [d855108]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [d114007]
- Updated dependencies [fa3ae59]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [59bd64d]
- Updated dependencies [66f4d11]
- Updated dependencies [78766ae]
- Updated dependencies [12b5b1e]
- Updated dependencies [caed5a9]
- Updated dependencies [1d4fa1d]
- Updated dependencies [dff2483]
- Updated dependencies [6de7369]
- Updated dependencies [b4266e3]
- Updated dependencies [6b7072c]
- Updated dependencies [48f64bb]
- Updated dependencies [91075e4]
- Updated dependencies [dc7315a]
- Updated dependencies [e945ca2]
- Updated dependencies [c3f4c2e]
- Updated dependencies [7996edf]
- Updated dependencies [3b38a38]
- Updated dependencies [f921977]
- Updated dependencies [f4efc7c]
- Updated dependencies [74087a7]
- Updated dependencies [e8d4e36]
- Updated dependencies [daf2fba]
- Updated dependencies [256d144]
- Updated dependencies [fd69880]
- Updated dependencies [4157792]
- Updated dependencies [f18c259]
- Updated dependencies [f30737a]
  - @stackra/runway@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/runway@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [fe51682]
- Updated dependencies [b9a59f8]
  - @stackra/runway@0.36.0
  - @stackra/config@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [16e6993]
- Updated dependencies [7ebd2cf]
- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [a3bb49a]
- Updated dependencies [901e269]
- Updated dependencies [4e996d1]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [35891b9]
  - @stackra/runway@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Patch Changes

- 7b5bc58: Published tarballs no longer hold the packages' own tests (STA-2917). Every `@stackra/*` package shipped `src` with
  its `__tests__` folders: 5,641 test files in 0.33.1, about 18.6 MB of the 106.6 MB unpacked, and the fake private
  keys, JWTs and payment keys in the tests of these six packages made consumers' secret scanners (Trivy, GitHub secret
  scanning of vendored code) report them as leaked credentials. The workspace pack hook now leaves `__tests__`,
  `__fixtures__`, `__snapshots__`, `__mocks__` and `*.test.*`, `*.spec.*`, `*.test-d.*` and `*.bench.*` files out of
  every tarball, and refuses to pack a file that would still be a test or hold a secret-shaped string. The
  `@stackra/webhooks` `signingKey` example no longer writes out a sample `whsec_` secret.
  
  Compatibility: no export changes. `src` still ships for source maps; only test files leave the tarball, and nothing
  under `exports` pointed at them.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [8ca387c]
- Updated dependencies [5ef9f71]
- Updated dependencies [422f765]
- Updated dependencies [c344c82]
- Updated dependencies [5ef9f71]
- Updated dependencies [1283d52]
- Updated dependencies [b30777a]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [760afd7]
- Updated dependencies [8a465a8]
- Updated dependencies [f79b3f6]
- Updated dependencies [bb80513]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [3b2742a]
- Updated dependencies [3d99f09]
- Updated dependencies [b052b6b]
- Updated dependencies [69526c3]
- Updated dependencies [eabcd6e]
- Updated dependencies [b51486a]
- Updated dependencies [19a4f6c]
- Updated dependencies [1893cce]
- Updated dependencies [c4a19e8]
  - @stackra/runway@0.34.0
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
  - @stackra/runway@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [0f7448f]
- Updated dependencies [c7144a0]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/runway@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/runway@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [5585893]
- Updated dependencies [ebfd942]
- Updated dependencies [670f75c]
  - @stackra/runway@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [0765ecc]
- Updated dependencies [f4df473]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/runway@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/runway@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/runway@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/runway@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/runway@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/runway@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/runway@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/runway@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/runway@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [2974e54]
- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/runway@0.21.0
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [671c9fd]
- Updated dependencies [3b48b0f]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/runway@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- e105174: The infrastructure and developer packages describe sops and figentra/secrets instead of Infisical (ADR 0525).
  
  - `@stackra/infra-aws-runtime`: the RDS Proxy login secret's description names the vault, not Infisical, so the next
    apply updates that description in place. The docs name the vault and runway's secrets sync.
  - `@stackra/infra-tools`: the tools-stack secrets sync is the vault's (`secretsSync` keeps its shape: `source`,
    `principal`, `externalId`); the missing external id error names the secrets sync.
  - `@stackra/infra-github`, `@stackra/infra-cloudflare`, `@stackra/infra-identity`, `@stackra/infra-observability`,
    `@stackra/runway`, `@stackra/mcp`, `@stackra/cli`, `@stackra/fiscal`, `@stackra/licensing`: docs and comments only.
    `githubPlan` still turns `providers.infisical` into the `INFISICAL_*` CI variables until plan phase P6.
- Updated dependencies [58e3066]
- Updated dependencies [2933e48]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [e105174]
- Updated dependencies [c239773]
- Updated dependencies [414586e]
- Updated dependencies [7a83de3]
- Updated dependencies [1f33c82]
  - @stackra/contracts@0.19.0
  - @stackra/runway@0.19.0
  - @stackra/config@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [baee3a3]
  - @stackra/runway@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [15cd10c]
- Updated dependencies [dbf1c33]
  - @stackra/runway@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- Updated dependencies [2da4d9d]
  - @stackra/runway@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/runway@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- Updated dependencies [4c6bf13]
  - @stackra/runway@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [89d4633]
- Updated dependencies [08be546]
- Updated dependencies [5bf8ad3]
  - @stackra/runway@0.16.0
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/runway@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [fda1d53]
  - @stackra/runway@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- Updated dependencies [3ccf74a]
- Updated dependencies [64e4840]
  - @stackra/runway@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/runway@0.14.2
  - @stackra/config@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [857a7fb]
  - @stackra/runway@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [54e05c6]
  - @stackra/runway@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [dc4b3f0]
- Updated dependencies [5d10209]
- Updated dependencies [6e61084]
  - @stackra/runway@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [e36505c]
  - @stackra/runway@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/runway@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [46951df]
  - @stackra/runway@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [a15cacf]
- Updated dependencies [4c0eead]
- Updated dependencies [4749967]
- Updated dependencies [f511762]
- Updated dependencies [e57b9a1]
- Updated dependencies [ea40871]
- Updated dependencies [0d65e3f]
- Updated dependencies [242ebe4]
- Updated dependencies [242ebe4]
- Updated dependencies [0d65e3f]
- Updated dependencies [c4348cd]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
- Updated dependencies [0d65e3f]
  - @stackra/runway@0.10.0
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2aeaec8]
- Updated dependencies [5030040]
- Updated dependencies [e80a99b]
- Updated dependencies [93bb1e7]
- Updated dependencies [b0d6fcc]
- Updated dependencies [2e43c48]
- Updated dependencies [2e43c48]
- Updated dependencies [ca1614e]
- Updated dependencies [f9c825d]
- Updated dependencies [bd3f314]
  - @stackra/runway@0.9.0
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
- Updated dependencies [02c47c3]
- Updated dependencies [67e7e8f]
  - @stackra/container@0.8.0
  - @stackra/runway@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/runway@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/runway@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/runway@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [67dac91]
- Updated dependencies [0183006]
- Updated dependencies [a736fb5]
- Updated dependencies [b74c373]
- Updated dependencies [2ed03e2]
  - @stackra/runway@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/runway@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [f7321ea]
  - @stackra/runway@0.5.0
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
- Updated dependencies [1a09488]
- Updated dependencies [d065062]
- Updated dependencies [d63eb09]
- Updated dependencies [2e94f1e]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/runway@0.4.0
  - @stackra/config@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [ae08e09]
- Updated dependencies [4ed7315]
- Updated dependencies [d53babc]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/runway@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Minor Changes

- d37c08f: Add the Apple identity provider. The seed's optional `appleSignIn` block (team id, services id, key id, and the name of
  the `.p8` key's stack config secret) puts it on `IdentityPlan.appleSignIn`; `identityStack` then creates it through
  ZITADEL's admin API, allows it on the default login policy and exports its id as `appleIdp`. Off without the block.
- 7487ba8: `identityStack` sets the instance's `DefaultLockoutPolicy`: an account locks after five failed password checks
  (STA-1580). The pinned `@pulumiverse/zitadel` 0.2.0 has no `maxOtpAttempts`, so OTP attempts keep ZITADEL's default
  until the provider is upgraded.

### Patch Changes

- Updated dependencies [9085c41]
- Updated dependencies [3e4c408]
- Updated dependencies [a4b8844]
- Updated dependencies [d37c08f]
  - @stackra/contracts@0.2.0
  - @stackra/runway@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- dba420f: Add the `IdentityHealthIndicatorDriver`, this package's driver of the contracts `HealthIndicator` port (ADR 0402).
- 58d9f32: Add `@stackra/infra-identity` (ADR 0171, ADR 0206): `parseIdentitySeed` checks `.stackra/zitadel/seed.yaml` (the staff
  organisation, the project and its roles, one OIDC client per app, the machine users, the dev users and the branding);
  `identityPlan` builds the plan of one ZITADEL instance from the root runway's `providers.zitadel` and the seed, with the
  callbacks of the environments it serves; `./node` adds `readIdentitySeed` and `identityStack`, the Pulumi slice that
  sets the token lifetimes, password rule and branding, and creates the staff organisation with its MFA sign-in policy,
  the project, roles, PKCE clients with no secret and machine users, exporting their ids.

### Patch Changes

- 1c230bd: `LoginPolicy` gains optional `externalProviderIds` and `secondFactors` (new `IdpSecondFactor` enum); the ZITADEL
  `IdpAdmin` driver brings an organisation's login-policy providers and second factors to exactly the listed ones, and the
  memory driver keeps a list a later policy leaves out. The infra-identity README names the `identity` machine's roles and
  its token as `IDENTITY_IDP_ADMIN_TOKEN`. STA-1263.
- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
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
- Updated dependencies [62c7ae1]
- Updated dependencies [37e1aa8]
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
- Updated dependencies [a1eb70f]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [3ccd0ab]
- Updated dependencies [769adee]
- Updated dependencies [4135a5a]
- Updated dependencies [c927e35]
- Updated dependencies [29c2d3e]
- Updated dependencies [2787c1e]
- Updated dependencies [8d304d6]
- Updated dependencies [e344058]
- Updated dependencies [a183131]
- Updated dependencies [fbf8fa4]
- Updated dependencies [4ea8dd0]
- Updated dependencies [3a5d71d]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/runway@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
