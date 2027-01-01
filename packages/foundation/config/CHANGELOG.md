# @stackra/config

## 0.39.0

### Patch Changes

- @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- 12192e7: One way to say "this value runs in dev and test only" (ADR 0541, amendment of 2026-12-09; STA-3944).
  `@stackra/config` adds `refuseDevOnly(key, fields)`, a zod `superRefine` callback, and `RUNNING_ENVIRONMENT_SCHEMA`,
  the `environment` field it reads. In `preview`, `staging` and `production` a named field still on `memory` (or on the
  values it lists, such as `ephemeral`) fails `buildConfig`, and so boot, with `ConfigInvalidError` naming the field,
  what the value loses and the runway key to set. `@stackra/repo-checks` adds the `dev-only-defaults` rule
  (`checkDevOnlyDefaults`, run by `pnpm validate`): a `memory` or `ephemeral` zod default must be named in a
  `refuseDevOnly` call or listed in `DEV_ONLY_DEFAULTS_ALLOWED` with a reason; `DEV_ONLY_DEFAULTS_BASELINE` is the ratchet
  of open gaps. The existing refusals of the actions, IAM, identity, tenancy and settings stores and the media scanner
  now use the helper. Nothing they refuse changes; the message now reads `the memory driver keeps …` instead of
  `the memory store keeps …`.

### Patch Changes

- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Minor Changes

- b9a59f8: Two more secret stores and an opt-in reload helper; boot wiring is STA-2804 (STA-258, ADR 0371 amendment of
  2026-12-06). `./node` adds `GcpSecretManagerSecretStoreDriver` (driver `gcp_secret_manager`, `GcpSecretManagerConfig`
  at `config.gcp_secret_manager`): it reads each secret's `latest` or pinned (`NAME@<version>`) version over REST with
  the runtime's own service-account token from the metadata server, eight at a time, through the location's regional
  endpoint when `location` is set, with a per-request `timeoutMs`; no key and no SDK. It also adds
  `FileSecretStoreDriver` (driver `file`, `SecretFilesConfig` at `config.secret_files`), which reads one file per secret
  from the folder a platform mounts (a Kubernetes Secret volume, Docker or Compose secrets), for self-hosted, on-premises
  and air-gapped installs. Every loading driver, AWS included, swaps its copy only when every read succeeded.
  
  `scheduleSecretReload(store, { everySeconds, timeoutMs, onError })` reloads a loading store on an interval and on
  `reloadNow()`, one reload at a time, keeping the last good values when a reload fails; each reload has a deadline
  (`timeoutMs`, 30 s by default), so a `load()` that never settles is reported to `onError` and the next tick loads
  afresh; `reloadNow()` never rejects, even when `onReload` or `onError` throws, so the interval leaves no unhandled
  rejection. The `file` driver opens each file once and checks its kind and size on that handle and on the bytes read,
  so a file swapped or grown after the check is never read in unchecked, and opens it non-blocking, so a FIFO named like
  a secret never stalls a load. `AwsSecretsManagerConfig` gains `timeoutMs` (10 s by default): the AWS client now has a
  3 s connection timeout, a request timeout that throws and three attempts, where the SDK's defaults never time out.
  
  This is the library half only: `bootApp` still binds the environment store, so no app booted by the framework uses
  these drivers or reloads until STA-2804 binds the configured store at boot and adds its interval setting (it waits for
  a CTO ruling on the reload policy); a host that wants it now binds and schedules a loading store itself. A reload
  reaches only code that reads `SecretStore.get` on each use: a `@Secret` configuration field picks up a new value only
  on restart.
  
  The `SecretStore` candidates are now `encore`, `memory`, `aws_secrets_manager`, `file` and `gcp_secret_manager`.
  This replaces the store half of the closed #1192; its names check against the sops ciphertext is not carried over,
  since CI reads its secrets from the self-hosted vault (ADR 0525, amendment 2026-12-05).

### Patch Changes

- @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- a1f251b: A service with no KMS can sign: `SecretSignerDriver`, the `secret` driver of the `Signer` port (`SignerConfig.driver:
  secret`). It signs ES256 with an ECDSA P-256 private key held as a secret, read from the bound `SecretStore` by the new
  `SignerConfig.secretName` and imported through Web Crypto, so it runs on Workers (a Worker secret or a Secrets Store
  binding) as well as on Node. The secret is PKCS#8 (PEM or base64 DER) or a JWK. The private key is imported
  non-extractable and the public key is derived from it, so every isolate over the same secret verifies the same
  signatures. An empty secret name, a missing secret or a key that is not P-256 is refused at the first signature, with
  an error that names the secret and never its value. The key id is `SignerConfig.keyId`, or the secret's name. Figentra
  Billing's usage service signs its daily usage summaries with it once it runs on Workers (STA-3542).

### Patch Changes

- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 422f765: Breaking for an existing self-hosted image that declares `dev` or `test`: it now stops booting. `readEnvironment` refuses a declared `dev` or `test` on a platform that is no developer machine and no known deployment, such as an image without infra metadata (before, only an unset variable was refused there, so a variable copied from a laptop made the image run as `dev` with memory stores, dev sign-in and an unbound audit trail). To fix an image that stops: set `STACKRA_ENVIRONMENT` to `preview`, `staging` or `production` in its runtime. The refusal says the same and names the platform's own reported values. A developer machine, a local test run, a deployed platform, and a call with no platform at all read the variable exactly as before. The README and the reader's file header now say exactly how a developer machine is decided (cloud `local` and name `local`, or name and type `test`), and that those values come from the platform's metadata, so a writer of that metadata must never give a deployment those values.
- 88a9d1a: Dev sign-in (STA-2795): a service run by `stackra dev` now accepts dev tokens, so a new app's protected routes can be
  called locally with no identity provider. `stackra dev token` prints one for the workspace's seeded dev user (or
  `--user`, `--realm`, `--scope` with `--scope-id`, `--role`, `--permission`, `--ttl`); the first `stackra dev` of a
  service makes the ES256 key pair and the user in `.stackra/dev-issuer.json` (git-ignored, mode 600) and hands the
  service only the public key in `STACKRA_DEV_ISSUER_KEYS` with `STACKRA_ENVIRONMENT=dev`.
  
  `@stackra/app`: `BearerConfig` reads `devKeys` (`STACKRA_DEV_ISSUER_KEYS`) and no environment: whether dev tokens
  pass is the answer of the one environment reader (`readEnvironment`, STA-2844), never a configuration value, so a
  values layer or a host override cannot turn dev sign-in on. `CallAuthenticator` and `BearerTokenGuard` verify through
  the new `verifyCallToken(token, config, keys, environment)`, which accepts a token from `DEV_ISSUER` under the dev keys
  with every check a real token gets, and pass it the reader's answer on every call. `devIssuerKeys(config,
  environment)` refuses dev keys in any running environment but `dev` with `ConfigInvalidError`, and `createApp` calls it
  with the environment it boots as, before the generated boot, so a deployed service that carries the key never
  starts. New exports: `DEV_ISSUER`, `createDevIssuerKey`, `mintDevToken`
  (`@stackra/app`) and `devIssuerKeys`, `verifyCallToken` (`@stackra/app/server`). ADR 0206, amendment of 2026-11-26.
  
  `@stackra/config`: `SAFETY_CRITICAL_VARIABLES` gains `STACKRA_DEV_ISSUER_KEYS`, so the dev key set is runtime-only
  like the running environment: `buildConfig` refuses `app.bearer.devKeys` from a values layer and `runway validate`
  refuses it in a runway `config` block. `@stackra/runway`: that refusal's message fits every safety-critical variable.
  
  `@stackra/infra-testbed`: the box sync leaves out `.stackra/dev-issuer.json`, as it does the dev secrets.
- 669ea0d: A service's generated Encore app now declares the cache, secrets and buckets its runtime drivers use (STA-2935):
  `stackra-encore/<member>/cache.ts` (a `CacheCluster` and its entries and sets keyspaces) when runway selects
  `config.cache.driver: encore`, `secrets.ts` (one `secret()` per `@Secret` name) when runway selects
  `config.secrets.store: encore`, and `buckets.ts` (one `Bucket` per `.bucket.ts` class). Their names are recorded and
  locked in the manifest's `encore` section, and an existing app's names can be adopted with
  `defineService({ encore: { cluster, keyspaces, buckets, secrets } })`. New runtime drivers run on them without importing
  `encore.dev`: `encore` for `Cache` (`@stackra/cache/node`), `encore` for `SecretStore` (`@stackra/config`) and
  `provided` for `EncoreBucket` (`@stackra/filesystem/node`, picked by `filesystem.encore.bucket`). A cache tag or cover set is never cut short of its longest live entry by a concurrent add, so `forgetTag` and
  `forget` always find it. An adopted cache cluster states its eviction policy
  (`cluster: { name, evictionPolicy }`, new `EncoreCluster` and `EncoreEvictionPolicy` types), which gen declares and locks
  beside the name, or is shared by several services of one app with `cluster: { name, declared: "elsewhere" }`, referenced
  through `CacheCluster.named`; a bare cluster name is refused.
- 5d0e7b5: One reader decides the environment a process runs as, and only the runtime sets it (STA-2844, ADR 0296 as amended on
  2026-11-26). `@stackra/config` adds `readEnvironment(raw, platform?)`, the closed list `StackraEnvironment` (`dev`,
  `test`, `preview`, `staging`, `production`), `isDeployedEnvironment`, `PlatformEnvironment`, `ENVIRONMENT_VARIABLE` and
  `SAFETY_CRITICAL_VARIABLES`. A configuration field mapped to `STACKRA_ENVIRONMENT` is now runtime-only: a runway
  `config` value or a test's `values` for it fails boot with `ConfigInvalidError`, and a `STACKRA_ENVIRONMENT` outside the
  list (`prod`, a typo) fails boot instead of reading as some environment. `@stackra/app/server` adds
  `providePlatformEnvironment`, and the server `createApp` builds the configuration with the reader's answer: a deployed
  Encore service with no variable runs as its deployed environment instead of `dev`, `dev` or `test` declared on a
  deployment fails boot, and so does a self-hosted image that reports no environment. `@stackra/gen` writes
  `stackra-encore/<member>/environment.ts` for every service that runs `@stackra/app`, imported first by each generated
  Encore file. `runway validate` and `stackra validate --repository` refuse a runway `config` block that sets such a field
  (`checkRuntimeOnlyConfig`, `runtimeOnlyFields`, `runtimeOnlyFieldsOf`).
  
  Upgrading: remove any `environment` value from a runway `config` block or a test's `values` for a configuration mapped to
  `STACKRA_ENVIRONMENT` (`outbox.relay_inbox`, `market_packs`), and set the variable on the runtime instead, or leave it
  unset on Encore Cloud. Regenerate with `stackra gen` so each service gets its `environment.ts`.
  
  Preview needs to be named. A deployed app with `STACKRA_ENVIRONMENT` unset, on a platform that reports its environment, boots as the environment the platform reports. So a preview deployment boots as `preview` only when the platform reports preview or `STACKRA_ENVIRONMENT=preview` is set; otherwise it boots as whatever the platform says.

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
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- 82c2718: Loading `@stackra/config/node` no longer needs `@aws-sdk/client-secrets-manager` installed. The AWS Secrets Manager store now imports the SDK, an optional peer, on its first `load()`, as the KMS client already did with `@aws-sdk/client-kms`.
  
  Before this, a service whose tests loaded config's node entry failed at import unless it installed the peer (BILLING-A's usage service: 20 test files).
- 93d63bb: `SignerConfig` has a `driver` field that picks the `Signer` driver: `ephemeral` by default, or `kms`. Before, no config field selected one, so a member that injected `Signer` (os audit) failed to boot with `UnresolvedPortError: ... its drivers are ephemeral, kms, and no config field selects one`, in production too.
  
  Production sets `driver: kms` with `kmsKeyId` in its runway values. `Signer` also declares its type-only port key (`contracts.Signer`), so `DriverName<Signer>` narrows to these two names.
  
  `SecretsConfig` is new: keyed `secrets` in this package, and exported with `SecretsConfig$` and `SecretsOptions`. Its `store` field picks the `SecretStore` driver: `memory` by default, or `aws_secrets_manager`. Nothing selected one before, and no runway environment sets one today, so `memory` keeps today's boots. A deployment that reads AWS Secrets Manager sets `store: aws_secrets_manager` in its runway values.
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Minor Changes

- 9ddce28: A service that injects @stackra/contracts' `Signer` can now pass gen. Before this, it failed with `port_unbound`, because no manifest listed a driver for the port. @stackra/config adds two `Driver(Signer)` drivers, configured by `SignerConfig` (`config.signer`: `keyId`, `kmsKeyId`, `region`):
  
  - `KmsSignerDriver` (`kms`) signs inside AWS KMS through the new `KmsClient` port in `./contracts`. Its default driver, `aws-sdk` (`AwsSdkKmsClientDriver` in `./node`), builds `new KMS({ region })` from `@aws-sdk/client-kms`, an optional peer, on first use; a host may bind its own.
  - `EphemeralSignerDriver` (`ephemeral`) uses a key pair made in process, for tests and local development.
  
  @stackra/contracts' `AwsKmsSignerDriver` and `MemorySignerDriver` are unchanged for code that builds a signer by hand.
  
  Bump step for a service that injects `Signer`: bind `kms` in production, set `config.signer.kmsKeyId` (and `region`) in runway, and add `@aws-sdk/client-kms` to its dependencies.

### Patch Changes

- @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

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
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/container@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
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
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Minor Changes

- e57b9a1: `stackra gen` writes an `env` section into `stackra.manifest.json` (ADR 0173 amendment 2026-11-04, STA-2104): one
  row per environment name the member's configuration classes declare (`Config({ env })` names and `@Secret` fields),
  with its kind (`secret`, `public`, `config`), type, rules, refused prefixes and environments; a service adds its
  hosted packages' rows, an app only their public rows, and each gets the Infisical path `/runtime/<member>`. `@Secret` takes an optional second
  argument, `{ refuse, environments }`, read by gen. `StackraManifest` types the section.

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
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

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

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
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- ae3d280: Add the `@stackra/config/contracts` entry and move the `SecretStore` port into it (one symbol, one entry): import it from
  `@stackra/config/contracts`; `@stackra/config` no longer exports it. Dependants import from the new entry.
- 2787c1e: Add `@stackra/config`, configuration classes of the programming model v3.1: the called-only kind base
  `Config({ schema, env })` whose class is the DI token and whose schema fields are typed on the class, host overrides
  under the `Base<Name>` alias, `configKey` (the key derivation gen shares), `@Secret("NAME")` on schema, integration and
  connection fields resolved blind through the `SecretStore` port and never serialised, `buildConfig` with the fixed
  layers (schema defaults, host override, env, runway values, secrets) validated and frozen, `ConfigInvalidError` naming
  paths, variables and secrets but never values, `hydrateEnv` for the public part (`PublicPart`, `BuildFacts`) or the
  whole env instance, the `env` value parsers folded in from the old `./env` entry; `./react` with `useConfig`; and
  `./testing`, which adds `.withConfig(Class, values)` and `.withSecrets(map)` to the testing module.
- a1fd4d6: Add the `InfisicalSecretStoreDriver` with `InfisicalConfig` and the `AwsSecretsManagerSecretStoreDriver` (`./node`) with
  `AwsSecretsManagerConfig`; both load once at boot and never list or report a value. `@aws-sdk/client-secrets-manager`
  is an optional peer.
- 396e384: Packages ship their `stackra.manifest.json` (listed in `files`), and the manifest gains a `config` section that gen
  reads for package config rows instead of the `*Config` name suffix. `stackra gen --check` refuses an unshipped manifest
  (`manifest_unshipped`). New memory drivers: `ConnectionStore` (integrations), `ScopeResolver` (scope),
  `RealtimeFanout` (realtime), `ErrorReporter` (errors), `SecretStore` (config) and `FlagProvider` (feature-flags).
  Generated file headers keep ` *` on continuation lines, so every generated header changes on the next regeneration.

### Patch Changes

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
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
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
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
