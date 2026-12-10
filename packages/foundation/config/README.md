# @stackra/config

Stackra configuration: deploy-time values as classes. A configuration is `class X extends Config({ schema, env })`;
the class is the DI token, its key is derived, its fields come from the schema, and secrets are named on schema fields
with `@Secret("NAME")` and resolved blind.

**Tier:** `tier:lib` (`packages/foundation/config`). Entries `.`, `./contracts`, `./react` and `./testing`. Depends on
`@stackra/contracts`, `@stackra/container`, `@stackra/validation` and zod; React is an optional peer of `./react`.

## What is here

| Entry         | Symbol                                     | Use                                                                      |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `.`           | `Config`                                   | `extends Config({ schema, env })`, called only                           |
| `.`           | `Secret`                                   | `@Secret("RESEND_API_KEY")` on a schema, integration or connection field |
| `.`           | `buildConfig`                              | the runtime's one way to make a configuration instance                   |
| `.`           | `hydrateEnv`                               | the generated `#stackra/env`: public part, or the whole instance         |
| `.`           | `env`                                      | `env.str()`, `env.url()`, `env.enum([...])` for build-time files         |
| `.`           | `configKey`                                | the key derivation gen shares                                            |
| `.`           | `scheduleSecretReload`                     | opt-in: reload a loading secret store on an interval or a signal          |
| `.`           | `ConfigInvalidError`                       | thrown at boot; names paths, variables and secrets, never values         |
| `.`           | `BuildFacts`, `PublicPart`, `ConfigValues` | types                                                                    |
| `./contracts` | `SecretStore`                              | the port secrets resolve through; the runtime binds its driver           |
| `./contracts` | `KmsClient`                                | the AWS KMS client the `kms` signer calls; the host binds its driver     |
| `./react`     | `useConfig`                                | `const site = useConfig(SiteConfig)` in a component                      |
| `./testing`   | `.withConfig`, `.withSecrets`              | added to `createTestingModule(...)` when the entry loads                 |

## Declaring a configuration

```ts
// src/schemas/commerce-options.schema.ts
export class CommerceOptions extends Schema {
  defaultCurrency: CurrencyCode = "USD";

  storefrontBaseUrl!: Url;

  @Secret("PRICING_API_KEY")
  pricingApiKey!: string;
}

// src/config/commerce.config.ts
export class CommerceConfig extends Config({
  schema: CommerceOptions,
  env: { storefrontBaseUrl: "STACKRA_STOREFRONT_BASE_URL" },
}) {}
```

Inject it by type (`constructor(private readonly config: CommerceConfig)`). A host overrides a package's
configuration under the same name, with the package class aliased `Base<Name>`, and `override` members only:

```ts
import { LoyaltyKitConfig as BaseLoyaltyKitConfig } from "@acme/loyalty-kit";

export class LoyaltyKitConfig extends BaseLoyaltyKitConfig {
  override maxRedeemPercent = 30;
  override ledger: DriverName<LoyaltyLedger> = "memory"; // a literal union restates its type
}
```

## Layers

Lowest first: the schema defaults, the host override, the `env` variables, runway's values for the key, then the
secrets. `buildConfig` validates the result with the schema's generated `X$` and freezes it. A nested object in a
later layer replaces the earlier one whole. An environment string is coerced to the type of the value it replaces.

A field mapped to a safety-critical variable (`SAFETY_CRITICAL_VARIABLES`: `STACKRA_ENVIRONMENT`, and the dev
sign-in's key set `STACKRA_DEV_ISSUER_KEYS`) is runtime-only: a value for it (a runway `config` block, a test's `values`) fails boot with `ConfigInvalidError` naming
the field and the variable, and `runway validate` refuses it before a deploy. A set `STACKRA_ENVIRONMENT` must name a
Stackra environment, so a typo fails boot instead of reading as some environment (STA-2844, ADR 0296 as amended on
2026-11-26).

## Secrets

A `@Secret` field is resolved by name through `SecretStore` and held in a non-enumerable getter: it never appears in
`JSON.stringify`, `Object.keys`, a spread, `console.log` or an error. Setting one through `env` or a values layer
throws. A schema with a secret never reaches a wire surface (gen's `secret_on_wire`).

Code that reads a secret itself reads it as a `Secret` (`@stackra/contracts`): `secrets.secret("RESEND_API_KEY")`
prints `[redacted]` in a log line, an error, JSON or a template literal, and `reveal()` gives the value where it goes to
its client. `get(name)` still answers the plain string every driver implements (ADR 0147 amendment of 9 Dec 2026).

## Secret store drivers

A deployed runtime reads its secrets from the platform's own store (`envSecrets` in `@stackra/app`), where runway's
sync writes them from `figentra/secrets` (ADR 0525). Beside it, three loading drivers read a deployment's secrets into
memory: the host that binds one awaits `load()` before it builds the configuration that reads them (`bootApp` binds the
environment store until STA-2804). A load swaps the copy only when
every read succeeded, so a failed reload keeps the last good values. No driver lists, logs or reports a value
(ADR 0371, amendment of 2026-12-06).

| Driver                               | Entry    | Configuration                                                                                                                                                    |
| ------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MemorySecretStoreDriver`            | `.`      | none: `memory`, the secrets a test sets (STA-1308)                                                                                                               |
| `AwsSecretsManagerSecretStoreDriver` | `./node` | `AwsSecretsManagerConfig`: region, secret ids and `timeoutMs` per request; the runtime's AWS role signs the reads                                                |
| `GcpSecretManagerSecretStoreDriver`  | `./node` | `GcpSecretManagerConfig`: project, `location` for regional secrets, ids (`NAME` or `NAME@<version>`), `timeoutMs`; the metadata server's service-account token signs the reads |
| `FileSecretStoreDriver`              | `./node` | `SecretFilesConfig`: the absolute folder the platform mounts secrets in (`/run/secrets`), one file per name, and optionally the `names` it must hold |

`SecretsConfig.store` (key `config.secrets`) picks the driver: `memory` unless config says otherwise, so a member
boots with no secrets config; a deployment sets `store: aws_secrets_manager`, `gcp_secret_manager` or `file` in its
runway values, and a service on Encore sets `config.secrets: { store: encore }`, so gen declares an Encore `secret()`
per `@Secret` name and the `encore` store reads them (STA-2935).

A JSON-object secret in AWS or Google Secret Manager gives one secret per string member. `@aws-sdk/client-secrets-manager`
is an optional peer; the Google driver calls the REST API with `fetch` and needs no SDK. The `file` driver drops one
trailing line break, reads only SCREAMING_SNAKE files (so Kubernetes' `..data` is skipped) and refuses a file over 64 KiB.
Every provider read is bounded: the AWS client has a 3 s connection timeout, a request timeout that throws (`timeoutMs`,
10 s by default) and three attempts; the Google driver has `timeoutMs` per request; the `file` driver opens each file
non-blocking, so a FIFO named like a secret never stalls a load.

### Opt-in reload helper (boot wiring is STA-2804)

`scheduleSecretReload(store, { everySeconds, timeoutMs, onError, onReload })` reloads a loading store every
`everySeconds` (0: only on `reloadNow()`, a rotation signal such as `SIGHUP`), one reload at a time, with an unref'd
timer. Each reload has a deadline, `timeoutMs` (30 s by default): a `load()` that never settles is reported to `onError`
as timed out, the reload answers `false`, and the next tick or `reloadNow()` starts a fresh `load()`, so a slow provider
can never stop reloads without a sign. A failed reload goes to `onError` and the store keeps answering from its last good
copy.

It is a helper, not wired in: `bootApp` still binds the environment store, so an app booted by the framework does not use
these drivers or reload until STA-2804 binds the configured store at boot, schedules it and adds its interval setting
(that waits for a CTO ruling on the reload policy). A host that wants it now binds and schedules a loading store itself,
as below. A reload reaches only code that reads `SecretStore.get` on each use (the edge signing keys' `secrets` driver):
a `@Secret` configuration field is resolved once, when its configuration is built, so it picks up a new value only on
restart.

```ts
const store = new GcpSecretManagerSecretStoreDriver(gcpConfig);
await store.load();
const reload = scheduleSecretReload(store, { everySeconds: 300, onError: (error) => reporter.report(error) });
process.on("SIGHUP", () => void reload.reloadNow());
```

## Signer drivers

A service that injects @stackra/contracts' `Signer` binds one of these drivers, configured by `SignerConfig` (key
`config.signer`), whose `driver` field picks it: `ephemeral` unless config says otherwise, so a member boots with no
signer config; production on AWS sets `driver: kms` with `kmsKeyId` in its runway values, and production with no KMS
(Workers) sets `driver: secret` with `secretName`. They are the container's twins of the contracts classes `AwsKmsSignerDriver` and `MemorySignerDriver`,
which they delegate to; code that builds a signer by hand keeps using those.

- **`kms`, `KmsSignerDriver`:** signs inside AWS KMS with `kmsKeyId`, and names each signature `keyId` (or the KMS key
  id). It takes a `KmsClient`: the `aws-sdk` driver in `./node` (`AwsSdkKmsClientDriver`) builds `new KMS({ region })`
  of `@aws-sdk/client-kms`, an optional peer, on first use, with the runtime's role; a host may bind its own. An
  empty `kmsKeyId` is refused at the first signature.
- **`secret`, `SecretSignerDriver`:** signs with an ECDSA P-256 private key held as a secret, through Web Crypto, for
  a runtime with no KMS (Workers: a Worker secret or a Secrets Store binding). It reads the secret `secretName` names
  from the bound `SecretStore` on first use, as PKCS#8 (PEM or base64 DER) or a JWK, imports it non-extractable and
  derives the public key from it, so every isolate over the same secret has the same key. The key id is `keyId`, or
  the secret's name. An empty `secretName`, a missing secret or a key that is not P-256 is refused at the first
  signature, naming the secret and never its value. Generate the key with
  `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256` and store it with the runtime's secret tool.
- **`ephemeral`, `EphemeralSignerDriver`:** a key pair made in process on first use, for tests and local development.
  It is lost on restart, so a signature that must outlive the process never comes from it.

## The environment

```ts
// the browser: only VITE_ / EXPO_PUBLIC_ / RENDERER_VITE_ fields, plus isDevelopment
export const env = hydrateEnv(EnvConfig, import.meta.env, { only: "public" });
// the Worker: the whole instance, secrets resolved from the bindings by name
export const serverEnv = (raw: unknown) =>
  hydrateEnv(EnvConfig, { ...import.meta.env, ...(raw as object) });
```

## The running environment

`readEnvironment(raw, platform?)` is the one reader of the environment a process runs as. Every check that `dev` or
`test` relaxes (memory stores, an unbound audit trail, dev sign-in, a memory scanner or nonce store) asks it, and
`isDeployedEnvironment` is the one gate for "outside dev and test", so they all agree (STA-2844).

- The answer is one of `StackraEnvironment`: `dev`, `test`, `preview`, `staging`, `production`. Any other value of
  `STACKRA_ENVIRONMENT` (`prod`, `Production`, a typo) is refused with `ConfigInvalidError`; it never reads as some
  environment.
- It reads only the runtime: `STACKRA_ENVIRONMENT` in `raw` and what the serving platform reports (`platform`, the
  shape of Encore's `appMeta().environment`), never a configuration value.
- With no platform (a developer tool, a unit test) unset is `dev`. Under `encore run` unset is `dev`; under
  `encore test` it is `test`.
- On a deployed platform unset is derived: `production` for type `production`, `preview` for `ephemeral`, else the
  platform's name when it is `preview`, `staging` or `production`, else `staging`. `dev` or `test` declared there is
  refused, and so is a value the platform's type or name contradicts.
- A platform that is no developer machine and no known deployment (a self-hosted image without infra metadata: empty
  name, cloud `local`) refuses an unset variable, so it fails closed instead of running as `dev`, and refuses a declared
  `dev` or `test` too, so a variable copied from a laptop cannot make it run as dev. It says to set `preview`, `staging`
  or `production`. An image that was started with `dev` or `test` stops booting until it sets one of those.
- A developer machine is decided by exactly this, and nothing else: the platform's cloud is `local` and its name is
  `local` (type `development`, `test` or empty; `production` and `ephemeral` types are deployments), or its name and type
  are both `test`. The three values come from the platform's own metadata, so they are only as trustworthy as whatever
  writes them: a writer of that metadata (Runway, an infra config) must never give a deployment those values.

```ts
import { isDeployedEnvironment, readEnvironment } from "@stackra/config";

if (isDeployedEnvironment(readEnvironment(process.env))) refuseMemoryDefaults();
```

A service gets the platform's report from the generated `stackra-encore/<member>/environment.ts`, which calls
`providePlatformEnvironment` of `@stackra/app/server` before the app loads.

## Dev-only values

ADR 0541 (amendment of 2026-12-09): a `memory` driver, or an `ephemeral` key, runs in `dev` and `test` only. A config
schema says so for a field with `refuseDevOnly`, and carries the running environment as `RUNNING_ENVIRONMENT_SCHEMA`;
its configuration class maps that field to `STACKRA_ENVIRONMENT`, so the value comes from the runtime and never from
runway or a test (STA-2844).

```ts
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";

export const CACHE_CONFIG_SCHEMA = z
  .object({ driver: z.enum(CACHE_DRIVERS).default("memory"), environment: RUNNING_ENVIRONMENT_SCHEMA })
  .superRefine(
    refuseDevOnly("cache", {
      driver: { why: "keeps entries in one process", select: "valkey, postgres or durable_object" },
    }),
  );

export class CacheConfig extends Config({ schema: CacheOptions, env: { environment: "STACKRA_ENVIRONMENT" } }) {}
```

In `preview`, `staging` and `production` a field still on a dev-only value (`memory` by default; list others with
`values`, such as `["ephemeral"]`) fails `buildConfig`, and with it boot, with `ConfigInvalidError` naming the field:
`driver: the memory driver keeps entries in one process, so staging refuses it: select valkey, postgres or
durable_object (runway config.cache.driver)`. Dev and test keep every default, so nothing needs setting to start.

The repo check `dev-only-defaults` (`@stackra/repo-checks`, run by `pnpm validate`) fails any `memory` or `ephemeral`
default that no `refuseDevOnly` call names and no reviewed allow-list entry explains.

## Testing

```ts
const app = await createTestingModule(LoyaltyKitModule)
  .withConfig(LoyaltyKitConfig, { ledger: "memory", maxRedeemPercent: 30 })
  .withSecrets({ RESEND_WEBHOOK_SECRET: "whsec_test" })
  .compile();
```

`withConfig` validates as at boot and replaces the class (and the base a host override stands in for). A secret a
test does not set reads as `test-secret:<NAME>` inside a configuration; the bound `SecretStore` answers only the names
given.

Governing ADRs: 0146 (as amended by 0294 and 0305), 0294 (decisions 19 and 20), 0295, 0296 (decision 1), 0305
(rule 34), 0173, 0231, 0269.
