# @stackra/infra-aws-runtime

## 0.39.0

### Patch Changes

- Updated dependencies [eb5fe8b]
  - @stackra/runway@0.39.0
  - @stackra/infra-tools@0.39.0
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
  - @stackra/infra-tools@0.38.0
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
  - @stackra/infra-tools@0.37.1

## 0.37.0

### Patch Changes

- 1d4fa1d: The AWS runtime plan skips a Postgres resource with `engine: figentra-data` (ADR 0544; STA-3616): Runway's `runway data`
  command provisions it on Figentra's own cluster, so it plans no RDS or Aurora server, no proxy and no cost for it. A
  workload alias that names a variable of such a database is refused, since AWS holds no parameter for it.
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
  - @stackra/infra-tools@0.37.0

## 0.36.1

### Patch Changes

- @stackra/runway@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/infra-tools@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [fe51682]
- Updated dependencies [b9a59f8]
  - @stackra/runway@0.36.0
  - @stackra/config@0.36.0
  - @stackra/infra-tools@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- 901e269: Runway now provisions the identity each calling service uses for service-to-service calls (STA-3586).
  
  `@stackra/runway`: a `service_principal` resource in the root `runway.yaml` names a calling service (`key`,
  `<product>.<member>`), its `svc_` public `id` (the one OS access grants name), an optional tenant (`scopeId`) and, when
  a member of this repository calls with it, that member (`caller`). A service member accepts calls from a principal by
  naming it in its `uses`. The new `runway principals <env>` command prints the plan anywhere. With `--apply`, in a CI
  job only, it creates each caller's ZITADEL service account, writes a new account's key file as the caller's Worker
  secret (`IDENTITY_SERVICE_ACCOUNT_KEY`, or the name its `identity.service_tokens.keySecret` gives), and prints each
  receiving member's `identity.service_principals` rows; `--write` puts them in its `runway.yaml`, where
  `ConfigServicePrincipalsDriver` reads them. An existing account keeps its key unless `--rotate` is given. New: the
  `ServiceAccounts` port with `ZitadelServiceAccountsDriver` and `MemoryServiceAccountsDriver`, the
  `WranglerWorkerSecretsDriver` of the `VaultWriter` port, `servicePrincipalPlan`, `servicePrincipalRowsOf`,
  `serviceAccountNameOf`, `provisionServicePrincipals`, `writeServicePrincipalRows` and `SERVICE_PRINCIPAL_SETTINGS`. No
  key file is ever printed or written to disk.
  
  `@stackra/infra-aws-runtime`: the runtime plan skips a `service_principal` resource. It is an identity, not an AWS
  resource, so it plans nothing and costs nothing.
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
  - @stackra/infra-tools@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- eabcd6e: A Postgres resource whose member consumers name `environments.<env>.database.extensions` now gets a one-shot Fargate
  task that creates them with the admin login in `template1` and every database, once per revision inside the apply, and
  every workload migration and service using that resource waits for it. A migration that needs an extension no longer
  fails on a fresh RDS or Aurora server. The task runs in its own outbound-only security group that the database admits,
  reads the password from the RDS Proxy secret (never from its definition or the state), and a failure stops the apply.
  `awsDatabases` takes an optional `ready` map that receives each run, and `awsWorkloads` an optional map it waits on.

### Patch Changes

- ee066a8: Public packages carry nothing internal (STA-2876). Examples, fixtures, comments, READMEs and changelogs use neutral
  names (acme, bistro, `dev.example`, `/Users/me`) instead of internal product, person, host, account and vault names.
  
  `@stackra/runway`: a pull request's preview host lives in the product's own zone. Set
  `environments.preview.domains.pullRequestZone` in the root runway (for example `preview.example`); a pull-request
  `publishProduct` without it is refused before any upload or write. `pullRequestPreviewHost(product, n, zone)` takes the
  zone and refuses one that is not a lowercase host name of two labels or more, and `PULL_REQUEST_PREVIEW_SETTINGS` no
  longer has `zone`.
  
  `@stackra/infra-testbed`: the boxes' EC2 key pair is a stack setting, `AwsTestbedOptions.keyPair` (Pulumi config
  `keyPair`). `TESTBED_DEFAULTS` now defaults `keyPair` to `stackra-testbed`, `keyFile` to `~/.ssh/stackra-testbed.pem`
  and `awsProfile` to `figentra`; a stack that uses another pair names it.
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
  - @stackra/infra-tools@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
  - @stackra/runway@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/infra-tools@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Minor Changes

- 0f7448f: A root runway can declare one `gotenberg` resource, the PDF engine `@stackra/documents` renders through. Runway runs it
  as an internal Fargate workload:
  
  - the Chromium image pinned by digest and pulled through the ECR pull-through registry named in
    `shared.network.registry`;
  - basic auth on, no URL fetching;
  - its own 443-only egress group;
  - FARGATE_SPOT outside production.
  
  `ensureGotenbergCredentials` writes the password once and hands every consumer `DOCUMENTS_GOTENBERG_URL` and
  `DOCUMENTS_GOTENBERG_AUTHORIZATION`.

### Patch Changes

- b33fb9d: A public workload's load balancer keeps a quiet connection for 180 s instead of the ALB default of 60, so an AI answer
  streamed as server-sent events (60 to 120 s, a ping every 15 s) is not cut mid-stream.
- 5ca7ec9: The runtime stack reads the VPC from the root runway's `environments.<env>.shared.network.vpcId` (an id or a
  `ref:<path>`, resolved from the stack config) and passes it to `awsRuntime`. Before, `awsRuntimeStack` passed no VPC,
  so every plan with a workload or a database failed with "Name the VPC (network.vpcId)". `runtimeNetwork` reports a
  `vpcId` that is not one id or `ref:`.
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
  - @stackra/infra-tools@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/runway@0.32.0
  - @stackra/infra-tools@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Minor Changes

- 670f75c: A workload can name `migrate: { command, timeoutMinutes? }`: a one-off task with the workload's image, env, secrets
  and resources that runs once per new revision before the service rolls, and stops the apply when it fails or times
  out (15 minutes by default). On AWS it is a second Fargate task definition run by a Pulumi dynamic resource through
  `@aws-sdk/client-ecs`, which the stacks repository must list beside `@pulumi/aws`.

### Patch Changes

- Updated dependencies [5585893]
- Updated dependencies [ebfd942]
- Updated dependencies [670f75c]
  - @stackra/runway@0.31.0
  - @stackra/infra-tools@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- a3a3190: A service runway's `environments.<env>.database.extensions` now takes only the Postgres extensions ADR 0160 approves:
  vector, pg_trgm, ltree, citext, pgcrypto, postgis, pg_stat_statements and btree_gist. `@stackra/runway` exports them
  as the `PostgresExtension` enum and the frozen `APPROVED_POSTGRES_EXTENSIONS` list, and the shipped
  `schema/service.json` carries them as an `enum` on `extensions.items`. Any other name is refused with its path.
  
  The AWS runtime plan carries each Postgres server's extensions (`DatabasePlan.extensions`, the names its member
  consumers list, once and sorted) and those it preloads (`preloadLibraries`). A server that preloads one gets its own
  parameter group (a cluster parameter group on Aurora) setting `shared_preload_libraries`, applied at the next reboot.
  
  `@stackra/database`'s `Extension` adds `BtreeGist`, so a migration may run `schema.createExtension(Extension.BtreeGist)`.
- f4df473: A worker workload needs no port: `port` and `health` are optional unless the workload is `public`, and an internal
  worker may name `healthCommand`, which becomes its Fargate container's health check (no port mapping is declared).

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
  - @stackra/infra-tools@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/runway@0.29.0
  - @stackra/config@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/infra-tools@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/runway@0.28.0
  - @stackra/infra-tools@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/runway@0.27.0
  - @stackra/infra-tools@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/runway@0.26.0
  - @stackra/infra-tools@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/runway@0.25.0
  - @stackra/infra-tools@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/runway@0.24.0
  - @stackra/infra-tools@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/runway@0.23.0
  - @stackra/infra-tools@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/runway@0.22.0
  - @stackra/infra-tools@0.22.0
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
  - @stackra/infra-tools@0.21.0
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
  - @stackra/infra-tools@0.20.0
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
  - @stackra/infra-tools@0.19.0
  - @stackra/container@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- Updated dependencies [baee3a3]
  - @stackra/runway@0.18.1
  - @stackra/infra-tools@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- Updated dependencies [15cd10c]
- Updated dependencies [dbf1c33]
  - @stackra/runway@0.18.0
  - @stackra/infra-tools@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- Updated dependencies [2da4d9d]
  - @stackra/runway@0.17.2
  - @stackra/infra-tools@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/runway@0.17.1
  - @stackra/infra-tools@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- Updated dependencies [4c6bf13]
  - @stackra/runway@0.17.0
  - @stackra/infra-tools@0.17.0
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
  - @stackra/infra-tools@0.16.0
  - @stackra/config@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/runway@0.15.0
  - @stackra/infra-tools@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- Updated dependencies [fda1d53]
  - @stackra/runway@0.14.4
  - @stackra/infra-tools@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- Updated dependencies [3ccf74a]
- Updated dependencies [64e4840]
  - @stackra/runway@0.14.3
  - @stackra/infra-tools@0.14.3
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
  - @stackra/infra-tools@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- Updated dependencies [857a7fb]
  - @stackra/runway@0.14.1
  - @stackra/infra-tools@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- Updated dependencies [54e05c6]
  - @stackra/runway@0.14.0
  - @stackra/infra-tools@0.14.0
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
  - @stackra/infra-tools@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [e36505c]
  - @stackra/runway@0.12.0
  - @stackra/infra-tools@0.12.0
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
  - @stackra/infra-tools@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [46951df]
  - @stackra/runway@0.11.0
  - @stackra/infra-tools@0.11.0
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
  - @stackra/infra-tools@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- bd3f314: A runway workload takes `command`, the container's arguments in place of the image's default, and `aliases`, which
  hand the image a variable of a Postgres resource it uses under the name it reads
  (`ZITADEL_DATABASE_POSTGRES_DSN: MAIN_DB_URL`). `runtimePlan` refuses an alias of a variable no used Postgres resource
  publishes, and `awsWorkloads` puts the arguments and each alias's SSM parameter in the task definition. Self-hosted
  ZITADEL, the first workload user, now plans in dev, staging and production (STA-1649).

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
  - @stackra/infra-tools@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Minor Changes

- 7776fbb: `runtimePlan` counts the tools stack's GPU tools in the monthly cost estimate: one `tools.<tool>` item each (hourly
  price x 730 hours x max replicas), so a dev plan with a GPU tool enabled is checked against its $150 cap.

### Patch Changes

- Updated dependencies [7dd35b3]
- Updated dependencies [02c47c3]
- Updated dependencies [67e7e8f]
  - @stackra/container@0.8.0
  - @stackra/runway@0.8.0
  - @stackra/config@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/infra-tools@0.8.0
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

- eaf4c2b: Postgres 18 is the production major (STA-1691, ADR 0238 amendment of 2026-10-31): a `resources.postgres` without a
  `version` plans 18, the GCP examples and messages name `POSTGRES_18`, and the tools stack's database task runs the pinned
  `postgres:18.6-alpine` client.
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

### Minor Changes

- 67a3f52: Declare the runway's Postgres resources (STA-1643, ADR 0493). `awsRuntime` now calls `awsDatabases`: one subnet
  group, then per database a security group admitting port 5432 only from the runtime's security groups, the RDS
  instance or Aurora cluster (encrypted, private, 14-day backups; dev and preview without deletion protection or a final
  snapshot), and RDS Proxy with TLS required, logging in through a Secrets Manager secret. The admin password arrives
  per database as a Pulumi secret input (`databasePasswords`), and `network.vpcId` is required once a database exists.
  `AwsRuntime.databases` returns each proxy endpoint and port.
- 1c75be6: Plan the runway's `resources` and `workloads` (STA-1642, ADR 0493). `runtimePlan` now adds each Postgres resource
  (`databases`: RDS or Aurora, the size's instance class, Multi-AZ and storage, 14 backup days, the members and workloads
  that use it), queue, topic, cache and bucket resources beside the member-derived ones, and each container workload
  (`workloads`: Fargate task size and count, exposure, env, secret names, uses), sized per environment from new catalogues
  (`small` where unsized; dev Postgres is `db.t4g.micro`, single-AZ). The plan carries a monthly `cost` estimate and is
  refused when it passes the environment's cap: `limits.monthly`, else $150 in dev and $500 in staging; production only
  warns until it has a cap. A member that uses an undeclared resource is refused. `planForMembers` leaves the shared
  resources and workloads to the environment's whole stack.
- d2cd103: Resource secrets (STA-1645, ADR 0493 decision 4). `resourceVariables(resource)` names a resource's connection
  details (`MAIN_DB_URL`, `_HOST`, `_PORT`, `_USER`, `_PASSWORD`), and `consumerVariables(plan)` lists the names each
  member or workload gets from the resources it uses. In the deploy job, `ensureDatabasePasswords` reuses each database
  password the job already has, or generates one and writes it blind to Infisical at `<env>:/runtime/<resource>` before
  the program uses it; `publishResourceSecrets` writes the applied host, port, user and TLS URL there after `pulumi up`.
  No value is logged or returned in a name.
- af9ecb1: Declare the runway's container workloads (STA-1646, ADR 0493). `awsRuntime` now calls `awsWorkloads`: one ECS
  cluster, private DNS namespace and log group per environment, a task execution role reading only the environment's SSM
  parameters, and per workload a Fargate task definition (its own secrets and the variables of the resources it uses as
  SSM references, never values), a service registered in the namespace, and CPU autoscaling between its bounds. A public
  workload gets an ALB in the public subnets admitting HTTPS from Cloudflare's ranges only, a TLS 1.3 listener on the given
  certificate and a target group checking its health path. One shared workload security group is created first, and the
  databases admit it. New options `workloads.publicSubnetIds`, `workloads.certificateArn` and `workloads.logRetentionDays`;
  `AwsRuntime.workloads` returns each service, internal host and public host.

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

- 58d9f32: Add `@stackra/infra-aws-runtime`, the Pulumi program part for the AWS runtime resources members declare in runway
  (ADR 0296, 0171): `runtimePlan` derives one environment's SQS queues (dead-letter queues, an SNS topic each on the
  `sns-sqs` provider), the shared and dedicated Valkey caches and the S3 buckets from the root and service runways, and
  `./node` adds `readRuntimePlan` (reads `runway.yaml` and `services/*/runway.yaml`) and `awsRuntime`, which declares
  them encrypted, private and tagged by environment, member and topology group.
- 26abe13: Add `awsRuntimeStack`, the runtime stack one service deploys through (`planForMembers`, the cache network from
  `shared.network` through `runtimeNetwork`), and the `AwsRuntimeHealthIndicatorDriver` (ADR 0402).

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
