# @stackra/identity

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/clients@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/panel@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/market-packs@0.39.0
  - @stackra/support@0.39.0
  - @stackra/transport@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/outbox@0.39.0
  - @stackra/queue@0.39.0
  - @stackra/scheduler@0.39.0
  - @stackra/iam@0.39.0
  - @stackra/privacy@0.39.0
  - @stackra/scope@0.39.0
  - @stackra/tenancy@0.39.0
  - @stackra/query@0.39.0
  - @stackra/settings@0.39.0

## 0.38.0

### Minor Changes

- ad1a2b8: More drivers now run on Cloudflare Workers (STA-3922, ADR 0542 decision 5). Each lists `worker` in `runtimes`, and the `worker-driver-closure` repository check shows that its whole import closure is Workers-safe:
  
  - `notifications.driver: notifications` (`NotificationsNotifierDriver`)
  - `search.driver: postgres` (`PostgresSearchDriver`, which reaches Postgres through Hyperdrive)
  - `access_log.sink: postgres` (`PostgresAccessLogSinkDriver`)
  - `reports.engine: postgres`, `reports.forecaster: http` and `reports.productAnalytics: posthog`
  
  gen's Workers wiring keeps these drivers instead of refusing the service.
  
  `@stackra/identity` adds `identity.approvalChallenges: none` (`NoneAppApprovalChallengesDriver`), for a product with no app approval. It fails closed: it stores nothing, it refuses to create a challenge or bind a device, and every read answers as for an unknown challenge. It runs on every runtime, so a product no longer needs its own copy.
  
  `WORKER_PORT_GAPS` now names the four ports that have no Workers driver in this release, so gen's refusal gives the reason and what to do: `ImageTransformer` (sharp), `ContentCredentials` (c2pa), `FileScanner` (clamd socket, AWS SDK) and `WebhookObjectSink` (AWS SDK).

### Patch Changes

- f9d7761: Code-scanning fixes from the 9 December security audit (STA-3975, SEC-08). `htmlToText` (`@stackra/support`) and
  `richTextPlainOf` (`@stackra/ui`) strip tags and comments until nothing changes, so a nested fragment such as
  `<scr<b>ipt>` no longer leaves a tag in the text. The XLSX reader's XML check (`@stackra/data-transfer`) drops comments
  and CDATA the same way. The file-contract lint rule (`@stackra/coding-standard`) no longer backtracks exponentially on
  a long shebang line. `stackra gen` writes generated import specifiers through one escaper that also escapes `<`, `>`,
  U+2028 and U+2029; today's generated files do not change. Runway's Encore deploy tree replaces every `*` of a
  package `imports` target, as Node does. The Electron sign-in listener draws its loopback port with `randomInt`. No
  API changes and nothing to do on upgrade.
- a77a7f3: Step-up measures the person behind the call (ADR 0406, amendment of 2026-12-09; STA-3978, audit finding F1).
  `CallAuthenticator` now derives the call's assurance (`amr`, `auth_time` and the level `assuranceOf` gives under
  `IdentityConfig.assuranceByMethod`) from the verified user token, or from a service's forwarded user token, and answers
  it as `CallAuthData.assurance`; `serveGuardedCall` and `servedCallOptions` add it to the call options, and
  `serveTypedCall` reads it back from the host's auth data (`authDataAssurance`). A user who stepped up now reaches
  `stepUp` actions, which every user was refused before. The pipeline routes a `stepUp` action by caller
  (`stepUpRoute`): a user, or a machine acting for a user, is measured; an agent runs only through a person's approval;
  a job or the system is not asked; a service, API client, webhook or anonymous caller alone is refused `forbidden`
  unless the action lists its kind in the new `stepUpExemptActors` option (`service`, `api_client` or `webhook` only,
  beside a `stepUp` level). `identity.operator.bootstrap`, `identity.session.end_user`, `identity.login_policy.set` and
  `privacy.hold.release` list `service`. See the 0.38 upgrade note, "Step-up".
- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/support@0.38.0
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/privacy@0.38.0
  - @stackra/panel@0.38.0
  - @stackra/market-packs@0.38.0
  - @stackra/scheduler@0.38.0
  - @stackra/iam@0.38.0
  - @stackra/scope@0.38.0
  - @stackra/tenancy@0.38.0
  - @stackra/settings@0.38.0
  - @stackra/clients@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/transport@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/outbox@0.38.0
  - @stackra/queue@0.38.0
  - @stackra/query@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/clients@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/panel@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/market-packs@0.37.1
  - @stackra/support@0.37.1
  - @stackra/transport@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/outbox@0.37.1
  - @stackra/queue@0.37.1
  - @stackra/scheduler@0.37.1
  - @stackra/iam@0.37.1
  - @stackra/privacy@0.37.1
  - @stackra/scope@0.37.1
  - @stackra/tenancy@0.37.1
  - @stackra/query@0.37.1
  - @stackra/settings@0.37.1

## 0.37.0

### Minor Changes

- 26f603e: Default server limits on emailed sign-in code sends (STA-3683, lifted from Tanel's production limits). The new
  `CodeSendLimitsService` counts each send per address (3 in 10 minutes and 10 a day on the web), per network address
  (20 in 10 minutes; an IPv6 caller counts by its `/64` prefix, since one machine holds the whole prefix) and against a
  global brake (120 a minute) that refuses every send and logs `identity_code_send_brake` at error level once a minute
  for the operations alert. The limits are taken in turn, per network first and the brake last, and a refused send
  spends nothing wider, so one caller cannot trip the brake for every member. Native apps get tighter numbers (2 and
  10), and a native app with no verified device proof while attestation is enforced gets the strict tier
  (`CodeSendTier.NativeUnattested`: 1 and 5). Every refusal is the same `RateLimitedError` with the same
  `Retry-After: 600` and no bucket numbers, so an answer never tells which limit was hit or whether an account exists.
  Every number is a `CodeSendLimitsConfig` setting (key `identity.code_send_limits`) with these defaults; the counters
  are token buckets in `@stackra/actions`' `RateLimitStore`, and a store outage lets the send through with an
  `identity_code_send_limits_unavailable` error line.
- 86f49d2: A service now accepts other services' calls from a configured list (STA-3565). The new `ConfigServicePrincipalsDriver`
  (`config`) answers the `ServicePrincipals` port from `ServicePrincipalsConfig.principals`
  (`identity.service_principals`), one row per calling service: its token subject, its `svc_` id, its
  `<product>.<member>` key and, for a tenant-bound service, its tenant. Runway renders the list per receiving service, so
  adding a caller is configuration, not code. Gen binds the driver by default in any service that declares
  `@stackra/app` and `@stackra/identity`. An empty list, the default, refuses every service token, as before; user tokens
  still pass. The driver does no I/O and imports no Node-only module, so it also runs on the Workers target.
- cca6ea8: Native device attestation instead of a web view bot check (STA-3682, lifted from Tanel's App Attest and Play Integrity
  work). `DeviceAttestationService` issues single-use challenges (`DeviceChallenges`, with `MemoryDeviceChallengesDriver`),
  registers an iOS App Attest key once, and judges a request's `x-device-proof` header into `verified`, `absent`,
  `invalid` or `unverifiable` through the new `AppAttestVerifier` and `PlayIntegrityVerifier` ports, bound to the
  challenge and the request's subject (`deviceProofPayload`). `DeviceAttestationConfig.mode` is `monitor` by default
  (record, refuse nothing); in `enforce` an unverified native request is strict (the email-code send limits' unattested
  tier) and `assertVerified` refuses it with `DeviceAttestationRefusedError`. `AppleAppAttestVerifierDriver` runs Apple's server checks (the chain to the App Attest root, the nonce, the key id, the
  App ID, the counter, the environment) over `AppleAppAttestConfig.appId`, with its keys and counters in the new
  `AppAttestKeys` port (`MemoryAppAttestKeysDriver`). `GooglePlayIntegrityVerifierDriver` asks Play to decode each
  standard token as the owner's service account (the `IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT` secret) and passes only
  this request hash and package, a Play-recognised app, a device meeting device integrity and a fresh verdict
  (`GooglePlayIntegrityConfig`, key `identity.play_integrity`); without the key every Android proof is `unverifiable`. `proveDevice` (`./native`) makes the header
  on the phone from `@expo/app-integrity`'s calls, which the app passes in. The README covers the store setup, the move
  from monitor to enforce, and the web view settings an app that keeps Turnstile in a React Native web view needs.
- f3d66e6: Native sign-in handoff and the email-code-only console BFF (STA-3684, STA-3699, lifted from Tanel's phone sign-in).
  
  - `NativeBffService` (`./node`) lets an Expo app sign in with Google, GitHub or any provider through the existing web
    OAuth clients: `login?client=native&challenge=<S256>` binds the app's PKCE challenge, the unchanged callback mints a
    one-time code (hashed at rest in the new `NativeSignInCodes` port, 60 seconds, single use) and redirects only to
    `BffConfig.nativeCallbackUrl`, and `POST exchange { code, verifier }` answers the session cookie and the user. A
    replayed code, a wrong verifier or an expired code is the one `native_sign_in_refused` and ends the session at the
    provider. `exchange` requires the CSRF header (`IdentityConfig.csrfHeader`, 403 without it, the code left unspent),
    so a cross-site form cannot sign a browser in to another account. `nativeCallbackUrl` must be an https Universal Link or App Link (the schema refuses a custom scheme);
    Runway already serves `apple-app-site-association` and `assetlinks.json` for the app's `identity.links` hosts.
    `signInWithProviderNatively` (`./native`) is the app half, and `MemoryNativeSignInCodesDriver` the one-process store.
  - `ConsoleBffService` (`./node`) is the operator and staff console's BFF: it refuses a start that selects an external
    provider and a callback whose ID token's `amr` lacks the emailed code (`CONSOLE_SIGN_IN_METHODS`), so a social
    sign-in is refused on the server. It has no setting a stray value could flip.
  - `BffService` gains three protected hooks (`admitLogin`, `admitClaims`, `completed`) the two subclasses use; its
    routes and answers are unchanged.
- 8fb3079: Postgres drivers for `ApiKeyStore`, `ServicePrincipals` and `AutomationPrincipals` (ADR 0541). API keys rest in
  `identity.api_keys` as the SHA-256 of the key only: the driver and a check constraint refuse anything else. Service
  principals rest in `identity.service_principals`, automation principals in `identity.automation_principals`. Each
  table is tenant-owned under the forced policy, with platform rows kept under a null tenant. The gateway finds a key by
  its hash, and a service token its principal by subject, through a `SECURITY DEFINER` lookup that returns ids only,
  then reads the row inside its tenant. The new `IdentityStoresConfig` (`identity.identity_stores`) picks each driver,
  and boot fails when a deployed environment (`preview`, `staging`, `production`) keeps any of them in memory.
  `ApiKeyStore` now declares its port key, so `DriverName<ApiKeyStore>` is `"memory" | "postgres" | "service"`.
  
  Upgrade: run the three new migrations (`identity.0003` to `0005`; the migrating role needs `CREATEROLE` for the
  system functions), then set `config.identity.identity_stores.apiKeys` (`postgres`, or `service` in a service that
  reads keys from identity) and `.automationPrincipals` to `postgres` in runway for every deployed environment.
  `.servicePrincipals` defaults to `config`, the configured callers (STA-3565), and takes `postgres` only in a service
  that keeps its principals in the table.
- dc08eed: Add a sign-up gate with a waitlist and invitations (STA-3546). The new `identity.signup.mode` setting (`open`,
  `waitlist` or `invite_only`, `open` by default) is editable in the dashboard per platform and per tenant, sent to
  clients and lockable. `./node` adds the `WaitlistEntry` model (table `identity.waitlist_entries`, migration
  `identity.0002`, owned by the tenant or the platform), `WaitlistService`, `SignupGateService` (`check(email)` refuses
  with `SignupClosedError` while sign-up is gated and the email holds no admitted entry or host invitation), the anonymous
  `identity.waitlist_entry.join@1`, the admin `identity.waitlist_entry.admit@1` and `identity.waitlist_entry.invite@1`
  actions with their permissions, and `WaitlistEntryResource`, the admin waitlist page. `.` adds `SignupClosedError`,
  `WaitlistClosedError` and the `identity.waitlist_entry.admitted.v1` event; `./contracts` adds `SignupMode` and
  `WaitlistStatus`. A host applies the new migration and calls the gate on its account-creation path.
- 1d39530: Store review sign-in (STA-3694, lifted from Tanel's review path). `StoreReviewSignInService` lets one configured
  review address (`StoreReviewSignInConfig.address`, key `identity.store_review_sign_in`) sign in with a fixed code from
  the `IDENTITY_STORE_REVIEW_CODE` secret, so App Review and Google Play review can sign in to a code-only app with no
  mail and no bot check. It ships off, fails closed while the code is missing or malformed (and logs
  `identity_store_review_sign_in_code_not_ready`), compares the code in constant time, limits the review address to 5
  checks a minute and 30 a day (`checksPerDay`, since the code never changes) across every network address, audits
  every check (`identity.store_review_sign_in.check@1`), and answers every failure with the one `StoreReviewSignInRefusedError`. The address and the code never appear in an audit entry, a
  log line or an error. The README section says how to set, rotate and turn it off.
- b78ff0c: Service tokens now run on every server runtime, including the Workers target (STA-3567). `ZitadelServiceTokensDriver`
  signs its RS256 JWT-profile assertion with Web Crypto instead of `node:crypto`, reads the same ZITADEL key file (PKCS#1,
  as ZITADEL issues it, or PKCS#8) from the secret store by name, and moves to the root entry. `./node` still re-exports it
  and `ServiceTokensConfig`, so existing imports keep working. A new fallback driver, `ClientCredentialsServiceTokensDriver`
  (`client_credentials`), gets the token with the OAuth client-credentials grant from the secret
  `IDENTITY_SERVICE_CLIENT_CREDENTIALS` (`clientId`, `clientSecret`). `ServiceTokensConfig.driver` chooses the driver;
  the default stays `zitadel`. In a generated service that field decides: gen no longer writes a `zitadel` default for the
  port, which the container would take ahead of config, so a follow-the-system default yields to any config field that
  selects its port's driver. The receiving side does not change. Gen's generated service wiring now takes
  `ServiceTokensConfig` from the root entry, so a Workers service does not load `./node` for it.
- 01d434b: Identity's step-up check and API-key store run on Cloudflare Workers (STA-3670, ADR 0542 decision 5):
  
  - `IdentityStepUpCheckDriver` (`StepUpCheck`, `identity`) and `ServiceApiKeyStoreDriver` (`ApiKeyStore`, `service`)
    declare `runtimes: ["node", "worker"]`. A service sent to `cloudflare-workers` keeps them, so an action with
    `stepUp` is checked there and an API-key call reads identity, instead of gen refusing the service.
  - On Workers the API-key cache is one per isolate; a revoked key still stops at the cache window at the latest.
  - A new `worker` test tier (`test:worker`) bundles a fixture Worker with wrangler and runs both drivers on workerd.
- 1ff0cb6: A deployed environment now refuses every dev-only config default that keeps state in one process (ADR 0541, amendment
  of 2026-12-09; STA-3944). Each config below gains an `environment` field read from `STACKRA_ENVIRONMENT` only, and
  `refuseDevOnly` fails boot in `preview`, `staging` and `production` with `ConfigInvalidError` naming the field, what
  the value loses and the runway key to set; `dev` and `test` keep every default.
  
  - `tenancy.tenant_keys`: `driver` `ephemeral` or `memory` (set `secret` or `kms`) and `store` `memory` (set
    `postgres`). Data sealed under a per-process key was unreadable after a restart (ADR 0541 decision 7.2).
  - `tenancy.custom_hostnames.driver` `memory` (set `cloudflare`).
  - `app.edge.nonces` `memory` (set `cache`, over a shared cache).
  - `cache.driver` `memory` (set `valkey`, `postgres`, `durable_object` or `encore`).
  - `queue.broker.driver` `memory` (set `valkey`, `topic` or `cloudflare_queues`).
  - `realtime.driver` `memory` (set `sse`, `websocket` or `durable_object`).
  - `filesystem.disk` `memory` (set `s3`, `gcs`, `r2`, `local` or `encore_bucket`).
  - `media.uploader` `memory` (set `http` or `tus`).
  - `notifications.driver` `memory` (set `notifications`).
  - `identity.approvalChallenges` `memory` (set the records driver your product registers).
  
  `@stackra/runway`'s `WORKERS_PACKAGE_PRESETS` gains `@stackra/realtime` (`realtime.driver: durable_object`), so
  `stackra create --target workers` writes it for a service that installs the package. `@stackra/repo-checks`'
  `DEV_ONLY_DEFAULTS_BASELINE` shrinks to `SignerConfig.driver`. The 0.37 upgrade note lists each value to set.
  
  `@stackra/gen` writes a host override of a package configuration as `Base<X>$.safeExtend({...})` instead of
  `.extend({...})`: zod refuses to overwrite a key of a refined object with `extend`, and a package schema now refines
  its object to refuse dev-only values; `safeExtend` keeps the refusal.

### Patch Changes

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
- 5045381: The README now spells out the Sign in with Apple token checks a server makes for the native sheet (a nonce per attempt,
  Apple's keys, issuer, audience, expiry, the nonce's SHA-256, single use) and how it sits beside the browser route and
  the native OAuth handoff (STA-3693). The mobile release runbook lists App Store guideline 4.8 with the Apple setup
  steps (capability, Services ID, key, identity provider) and the store review sign-in in its first-release checklist.
- 7919c68: A failed BFF sign-in callback is no longer silent (STA-3966). `BffService` (and `ConsoleBffService`, `NativeBffService`) now classify every failure with the new `SignInFailureReason` (a missing sign-in cookie, a state mismatch, a provider error or missing code, a refused code, a provider outage, an unreadable token, a wrong issuer, audience, expiry, nonce or provider session, a surface refusal, or a failed handover) and record it three ways: an `identity.sign_in.failed@1` audit entry (`refused`, code `sign_in_<reason>`), a warn log `identity_sign_in_failed` and the counter `identity.sign_in.failed` labelled `reason`. None of them holds a token, code, state or nonce. The ports are read from an optional trailing `Container` constructor argument, each only when bound, so a host without a logger, metrics or audit trail signs in as before. The browser still gets `sign_in_error=1`; a provider outage or a failed handover also gets `sign_in_retry=1`, so the app can offer "try again" instead of a refusal.
- 5a3cd4b: `IdentityConfig$`'s contract now says that a member's generated override extends it with `safeExtend`, which keeps the dev-only refusal on its object (STA-4029). No behaviour changes.
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [7d6999a]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [fb4972d]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [1026715]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [ff37f93]
- Updated dependencies [57cf299]
- Updated dependencies [ef7a475]
- Updated dependencies [d27fa09]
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
- Updated dependencies [33a32a6]
- Updated dependencies [f135059]
- Updated dependencies [d80908e]
- Updated dependencies [7743733]
- Updated dependencies [8e10606]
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
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/ui@0.37.0
  - @stackra/panel@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/iam@0.37.0
  - @stackra/settings@0.37.0
  - @stackra/tenancy@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/transport@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/query@0.37.0
  - @stackra/outbox@0.37.0
  - @stackra/privacy@0.37.0
  - @stackra/queue@0.37.0
  - @stackra/scheduler@0.37.0
  - @stackra/events@0.37.0
  - @stackra/support@0.37.0
  - @stackra/clients@0.37.0
  - @stackra/scope@0.37.0
  - @stackra/model@0.37.0
  - @stackra/storage@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/market-packs@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/clients@0.36.1
  - @stackra/database@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/market-packs@0.36.1
  - @stackra/support@0.36.1
  - @stackra/transport@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/outbox@0.36.1
  - @stackra/queue@0.36.1
  - @stackra/scheduler@0.36.1
  - @stackra/iam@0.36.1
  - @stackra/privacy@0.36.1
  - @stackra/scope@0.36.1
  - @stackra/tenancy@0.36.1
  - @stackra/query@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [e786245]
- Updated dependencies [cb6eb77]
- Updated dependencies [b9a59f8]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
- Updated dependencies [f895d14]
  - @stackra/scope@0.36.0
  - @stackra/iam@0.36.0
  - @stackra/tenancy@0.36.0
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/outbox@0.36.0
  - @stackra/clients@0.36.0
  - @stackra/privacy@0.36.0
  - @stackra/scheduler@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/market-packs@0.36.0
  - @stackra/queue@0.36.0
  - @stackra/query@0.36.0
  - @stackra/transport@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
  - @stackra/support@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 5a6e854: Tenant administrators can read and set their tenant's login policy, including forcing a second factor for everyone:
  `ShowLoginPolicyQuery` (`identity.login_policy.read@1`, L1) and `SetLoginPolicyAction` (`identity.login_policy.set@1`,
  L3 with an `aal2` step-up, audited before and after). The organisation comes from the session's scope through the
  host's new `IdpOrganizations` port (memory driver included); a policy that would lock everyone out or names an
  unconfigured provider is refused with `LoginPolicyRejectedError` before any provider write. `IdpAdmin` gains
  `getLoginPolicy` (ZITADEL and memory drivers).
  
  `ZitadelIdpAdminDriver.setLoginPolicy` fixes, found against a live ZITADEL: a second change of an organisation's policy
  no longer fails with 409 (ZITADEL leaves `isDefault: false` out of its answer, so the driver always re-added the
  policy); saving rules already in force no longer fails with `Errors.Org.LoginPolicy.NotChanged`; and the first change
  keeps the default's check lifetimes, passkey (multi-factor) setting, second factors and providers instead of resetting
  them.
  
  The policy's separate provider writes now run in a sign-in-safe order: the missing second factors and providers are
  added first, a forced second factor or a sign-in method turned off is applied only after every addition succeeded,
  and the factors and providers no longer listed are removed last (a relaxed rule goes first). A write that fails part
  way leaves a looser policy, never a tenant forced to a factor it is not offered or with no way to sign in.
  
  `IdpOrganizations.organizationOf` answers an `IdpOrganization` (the organisation and the scope node it belongs to) and
  only for that exact node, never a descendant; both login policy calls refuse with `NotFoundError` unless that node is
  the call's own scope, so a grant held at a branch can never change the whole tenant's sign-in rules. The set call
  records its audit (the policy before and the one attempted) before the provider writes, so a refused write is still
  recorded with what it tried.
  
  A forced second factor covers everyone: `ZitadelIdpAdminDriver` writes ZITADEL's `forceMfaLocalOnly` as `false` with
  the rules (it was carried over, so a policy forced on local sign-ins only left external-provider users without a second
  factor), keeps it until the added factors are offered, and `getLoginPolicy` reads a policy forced on local sign-ins
  only as not forced. The driver also reads every page of the providers a login policy links, not the first 100.

### Patch Changes

- Updated dependencies [a9ec0c3]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [6b90f5f]
- Updated dependencies [9648943]
- Updated dependencies [2738f35]
- Updated dependencies [d614b4b]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [2947027]
- Updated dependencies [ad89035]
- Updated dependencies [1f9406f]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/queue@0.35.0
  - @stackra/clients@0.35.0
  - @stackra/outbox@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/events@0.35.0
  - @stackra/privacy@0.35.0
  - @stackra/tenancy@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/iam@0.35.0
  - @stackra/container@0.35.0
  - @stackra/scheduler@0.35.0
  - @stackra/scope@0.35.0
  - @stackra/query@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/market-packs@0.35.0
  - @stackra/support@0.35.0
  - @stackra/transport@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 95a5714: New entry `@stackra/identity/react/session`: `useSession`, `SessionGate` and their types (`SessionValue`,
  `SignedInSession`, `SessionGateProps`) without the identity kit's blocks. Nothing it loads imports `@stackra/ui` or a
  UI library, so a lean app (the starter console) can read the session without installing HeroUI, React Aria, Recharts,
  Motion, Lucide or React Hook Form. `@stackra/identity/react` still exports every name it did (STA-2832).

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [4d1952d]
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [a0f3ad6]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [a1e3a6f]
- Updated dependencies [6add9b1]
- Updated dependencies [80130cb]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/queue@0.34.0
  - @stackra/scheduler@0.34.0
  - @stackra/outbox@0.34.0
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/iam@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/privacy@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/support@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/clients@0.34.0
  - @stackra/container@0.34.0
  - @stackra/events@0.34.0
  - @stackra/market-packs@0.34.0
  - @stackra/query@0.34.0
  - @stackra/scope@0.34.0
  - @stackra/storage@0.34.0
  - @stackra/tenancy@0.34.0
  - @stackra/transport@0.34.0

## 0.33.1

### Patch Changes

- e885a38: A service no longer refuses to boot with "its drivers are X, Y, and no config field selects one" for six ports: each now has a config field that picks its driver, with a default. `DatabaseConfig.driver` selects `Database` (`postgres`; `memory` stays the testing driver a test picks with `useDrivers`). The new `SettingsConfig` (key `settings`) holds `store` for `SettingValueStore` and `floors` for `SettingFloorSource`, both `memory`. The new `StorageConfig` (key `storage`) holds `driver` for `Storage` (`memory`; an app still gets `web` or `native` from gen's per-runtime defaults, which come first). `IdentityConfig` gains `sessionStore` for `SessionStore` and `approvalChallenges` for `AppApprovalChallenges`, both `memory`. The ports `Database`, `Storage` and `AppApprovalChallenges` declare their keys, so `DriverName<…>` narrows to their drivers. Production sets `settings.store`, `settings.floors`, `storage.driver` and `identity.approval_challenges` in config to choose its own drivers.
- Updated dependencies [e885a38]
- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/database@0.33.1
  - @stackra/contracts@0.33.1
  - @stackra/tenancy@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/scheduler@0.33.1
  - @stackra/outbox@0.33.1
  - @stackra/queue@0.33.1
  - @stackra/iam@0.33.1
  - @stackra/privacy@0.33.1
  - @stackra/scope@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/clients@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/market-packs@0.33.1
  - @stackra/transport@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/query@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [ad4e5bf]
- Updated dependencies [7c34d68]
- Updated dependencies [26a2d54]
- Updated dependencies [7c34d68]
- Updated dependencies [7c34d68]
- Updated dependencies [03da426]
- Updated dependencies [246594d]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [22493bf]
  - @stackra/actions@0.33.0
  - @stackra/scope@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/iam@0.33.0
  - @stackra/queue@0.33.0
  - @stackra/market-packs@0.33.0
  - @stackra/tenancy@0.33.0
  - @stackra/database@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/clients@0.33.0
  - @stackra/outbox@0.33.0
  - @stackra/scheduler@0.33.0
  - @stackra/privacy@0.33.0
  - @stackra/query@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/events@0.33.0
  - @stackra/transport@0.33.0
  - @stackra/validation@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
- Updated dependencies [2c6be3c]
- Updated dependencies [54db249]
  - @stackra/config@0.32.0
  - @stackra/scope@0.32.0
  - @stackra/ui@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/clients@0.32.0
  - @stackra/database@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/market-packs@0.32.0
  - @stackra/outbox@0.32.0
  - @stackra/queue@0.32.0
  - @stackra/scheduler@0.32.0
  - @stackra/privacy@0.32.0
  - @stackra/tenancy@0.32.0
  - @stackra/query@0.32.0
  - @stackra/iam@0.32.0
  - @stackra/transport@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/events@0.32.0
  - @stackra/support@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
- Updated dependencies [7179d1a]
  - @stackra/actions@0.31.0
  - @stackra/database@0.31.0
  - @stackra/ui@0.31.0
  - @stackra/clients@0.31.0
  - @stackra/outbox@0.31.0
  - @stackra/queue@0.31.0
  - @stackra/scheduler@0.31.0
  - @stackra/iam@0.31.0
  - @stackra/privacy@0.31.0
  - @stackra/scope@0.31.0
  - @stackra/tenancy@0.31.0
  - @stackra/query@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/events@0.31.0
  - @stackra/market-packs@0.31.0
  - @stackra/support@0.31.0
  - @stackra/transport@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 336eacc: An API key has a mode, test or live, written into its text after the kind's prefix (`stackra_sk_test_…`).
  `mintApiKey(kind, config, mode)` takes it (live by default), `parseApiKey` and `VerifiedApiKey` answer it, and a key
  minted before modes reads as live. `ApiKeyRecord` gains `mode` and `versionPin`; the verifier refuses a key whose text
  names another mode than its record. New `ApiKeyMode` enum in `./contracts`.
- 751dd95: `ServiceApiKeyStoreDriver` (`./node`, driver `service`): the `ApiKeyStore` of a service that answers API-key calls. It
  reads a key's record from the identity service by hash (`principals.api_key.verify@1`), caches a verified record for
  the new `IdentityConfig.apiKeyCacheSeconds` (30 by default), never caches an unknown key, and forgets a principal's
  records at once on `evictPrincipal` (a revoke). Worst case after a revoke whose event has not arrived: the cache window.
- d5a7d0a: **Breaking route change.** Every action and query route now sits under its API area. Gen prefixes each derived route with `/<area>`: the
  action's or query's `area`, else the service's own `defineService({ area })`, else `app` (`PUT
  /app/orders/:orderId/cancel`). Every manifest action entry records its `area`, so the committed manifests,
  `openapi.json` and the SDKs move to the prefixed paths.
  
  Gen also refuses, in its full pass (STA-340):
  
  - `endpoint_collision`: two calls on one method and path once parameter names are erased (`GET /app/orders/:orderId`
    and `GET /app/orders/:id`). Until now `openapi.json` silently kept only one of them.
  - `endpoint_versioned`: a `v<digits>` path segment (paths stay unversioned; API versions are dates).
  - `endpoint_area_mismatch`: an `endpoint: { method, path }` override outside its area's prefix.
  - `endpoint_method_mismatch`: a query not on `GET`, an action on `GET`, or a transition overridden away from `PUT`.
  - `job_without_system_actor`: a `job` without the `system` or `job` actor.
  - `cron_input_invalid`: a `job.cron.input` property the input schema does not have, a required one it omits, or a
    value of another JSON type.
  - `intent_phrases_missing`: `intent: true` without a non-empty `actions.<key>.intents` list in a base-language
    catalogue.
  
  The routes outside their area move under it: loyalty-kit's five overrides to `/app/loyalty/...`, the award
  verification to `GET /public/awards/verify`, `CONSENT_SNAPSHOT_PATH` to `/public/consent/snapshots`,
  `ANALYTICS_INGEST_PATH` to `/public/analytics/batches`, `DEVICE_ORDER.acknowledgedPath` to
  `/app/devices/acknowledged` and `CLIENT_RESULT_ACTION.path` to `/app/runs/:runId/client-result`. The committed
  `stackra.manifest.json` of every package with a route (access-log, collaboration, data-maintenance, devices, identity,
  media, privacy, segments, tenancy, webhooks and the packages above) records each entry's `area` and its prefixed path.
  
  The identity lock accepts this move once: an endpoint whose new route is exactly `/<its own area>` plus the locked
  path, with the same method, keeps its identity without `@Renamed`. A move to another area, a method change, or a route
  that already started with an area moving again is still refused with `identity_changed`.
  
  What a product does on its bump: run `stackra gen` and commit the regenerated `stackra.manifest.json` and
  `openapi.json` of each member. Nothing else; no `@Renamed`. Clients regenerate from the new manifests, so a caller
  pinned to an old path (none before launch) would need the prefixed one.

### Patch Changes

- 38808c2: A mode is never assumed: `parseApiKey` answers no mode for a key without a mode segment, and the verifier refuses a
  key whose text or record has no mode, so live comes only from a key issued live.
- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [85cd1b5]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [d8d78f0]
- Updated dependencies [7b5a381]
- Updated dependencies [0394e56]
- Updated dependencies [a426842]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [98a8940]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [98a8940]
- Updated dependencies [ef49e63]
- Updated dependencies [a3a3190]
- Updated dependencies [265a3ee]
- Updated dependencies [d5a7d0a]
- Updated dependencies [15dba8d]
- Updated dependencies [d3c8b27]
- Updated dependencies [d3c8b27]
  - @stackra/actions@0.30.0
  - @stackra/ui@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/iam@0.30.0
  - @stackra/database@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/outbox@0.30.0
  - @stackra/queue@0.30.0
  - @stackra/scheduler@0.30.0
  - @stackra/privacy@0.30.0
  - @stackra/container@0.30.0
  - @stackra/clients@0.30.0
  - @stackra/tenancy@0.30.0
  - @stackra/scope@0.30.0
  - @stackra/query@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/config@0.30.0
  - @stackra/events@0.30.0
  - @stackra/market-packs@0.30.0
  - @stackra/transport@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [09b2c41]
- Updated dependencies [8ad5f87]
- Updated dependencies [11a19a7]
- Updated dependencies [0e8f570]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/database@0.29.0
  - @stackra/scope@0.29.0
  - @stackra/tenancy@0.29.0
  - @stackra/clients@0.29.0
  - @stackra/outbox@0.29.0
  - @stackra/queue@0.29.0
  - @stackra/scheduler@0.29.0
  - @stackra/iam@0.29.0
  - @stackra/privacy@0.29.0
  - @stackra/query@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/ui@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/events@0.29.0
  - @stackra/market-packs@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/transport@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/scheduler@0.28.0
  - @stackra/clients@0.28.0
  - @stackra/database@0.28.0
  - @stackra/outbox@0.28.0
  - @stackra/queue@0.28.0
  - @stackra/iam@0.28.0
  - @stackra/privacy@0.28.0
  - @stackra/scope@0.28.0
  - @stackra/tenancy@0.28.0
  - @stackra/query@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/ui@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/events@0.28.0
  - @stackra/market-packs@0.28.0
  - @stackra/support@0.28.0
  - @stackra/transport@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [4a4d817]
- Updated dependencies [8a70552]
  - @stackra/database@0.27.0
  - @stackra/outbox@0.27.0
  - @stackra/queue@0.27.0
  - @stackra/scheduler@0.27.0
  - @stackra/iam@0.27.0
  - @stackra/privacy@0.27.0
  - @stackra/scope@0.27.0
  - @stackra/tenancy@0.27.0
  - @stackra/clients@0.27.0
  - @stackra/query@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/ui@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/events@0.27.0
  - @stackra/market-packs@0.27.0
  - @stackra/support@0.27.0
  - @stackra/transport@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- 9b02a7c: A host binds the actions and queries of each package module it hosts, as it does that package's services: they are
  the module's surface, so a test or a client can call one by class (`run(EnrollMemberAction, …)`) without a host class
  injecting it. A published package's manifest lists its actions and queries in `services` with their constructor
  tokens, and the host wiring binds each one with them.
- Updated dependencies [93e358e]
- Updated dependencies [9b02a7c]
- Updated dependencies [9cee75d]
- Updated dependencies [a9f21b6]
- Updated dependencies [e5da198]
  - @stackra/database@0.26.0
  - @stackra/privacy@0.26.0
  - @stackra/tenancy@0.26.0
  - @stackra/actions@0.26.0
  - @stackra/iam@0.26.0
  - @stackra/ui@0.26.0
  - @stackra/outbox@0.26.0
  - @stackra/queue@0.26.0
  - @stackra/scheduler@0.26.0
  - @stackra/scope@0.26.0
  - @stackra/query@0.26.0
  - @stackra/clients@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/events@0.26.0
  - @stackra/market-packs@0.26.0
  - @stackra/support@0.26.0
  - @stackra/transport@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- fd0e4a9: `verifyZitadelSignature` is exported from `@stackra/identity`, beside `claimsActionResponse`. A service that answers the
  claims action (`IdpAdmin.installClaimsAction`) checks the `ZITADEL-Signature` header over the raw body with it before it
  reads the body, without copying the HMAC check.
- Updated dependencies [1d7bbc1]
- Updated dependencies [dc9da69]
- Updated dependencies [8f8ddcf]
- Updated dependencies [3942ab1]
  - @stackra/database@0.25.0
  - @stackra/tenancy@0.25.0
  - @stackra/outbox@0.25.0
  - @stackra/queue@0.25.0
  - @stackra/scheduler@0.25.0
  - @stackra/iam@0.25.0
  - @stackra/privacy@0.25.0
  - @stackra/scope@0.25.0
  - @stackra/clients@0.25.0
  - @stackra/query@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/ui@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/events@0.25.0
  - @stackra/market-packs@0.25.0
  - @stackra/support@0.25.0
  - @stackra/transport@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
- Updated dependencies [2df7162]
- Updated dependencies [2df7162]
  - @stackra/actions@0.24.0
  - @stackra/database@0.24.0
  - @stackra/scope@0.24.0
  - @stackra/clients@0.24.0
  - @stackra/outbox@0.24.0
  - @stackra/queue@0.24.0
  - @stackra/scheduler@0.24.0
  - @stackra/iam@0.24.0
  - @stackra/privacy@0.24.0
  - @stackra/tenancy@0.24.0
  - @stackra/query@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/ui@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/events@0.24.0
  - @stackra/market-packs@0.24.0
  - @stackra/support@0.24.0
  - @stackra/transport@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Minor Changes

- a42a80c: A service now proves who it is when it calls another service, and who it acts for.
  
  - An outgoing service call sends the service's own token (`Authorization: Bearer`). `ServiceTokens` in
    `@stackra/identity` answers it, with a memory driver for tests; the token is issued for the receiving product's
    project, set per module in `clients.audiences`.
  - When the call acts for a user, it also sends that user's own token in `Stackra-On-Behalf-Of`. `serveGuardedCall` in
    `@stackra/app/server` keeps that token for the one request and empties it when the request ends. It is never put on
    the actor, the call context, a log, an error or an event.
  - A user's token travels one hop. A service called for a user forwards it again only into an action that declares
    `onBehalfOf: { secondHop: true }`; otherwise its own calls carry the service token alone.
  - `ServiceClientSessionDriver` (`service`) is the `ClientSession` a service binds for its generated clients, and
    `ClientSession.headers` now receives the call it is about to send.
  - Generated endpoints name their action to `serveGuardedCall`, which reads its second-hop option. A hand-written
    controller forwards only a user's own token, never a forwarded one.
- f790fa1: A service now gets its own token from ZITADEL by itself, and sends it on every call to another service.
  
  - `ZitadelServiceTokensDriver` (`zitadel`, in `@stackra/identity/node`) signs in as the service's own ZITADEL
    service account with the JWT profile. It reads the account's key file from the secret store, signs a short-lived
    assertion, and asks the issuer for a token for the receiving product's project. Each token is reused until shortly
    before it expires, and callers asking at the same moment share one request. The key and the tokens are never
    logged, never put in an error and never put in an event. If the issuer refuses, the error is
    `ServiceTokenRefusedError`. If it cannot be reached or is failing, the error is `ServiceTokenUnavailableError`.
  - A service that declares `@stackra/app`, `@stackra/clients` and `@stackra/identity` now uses the `service` client
    session and the `zitadel` token driver by default, so its generated clients need no extra wiring.
  - If a call goes to a producer module that has no `clients.audiences` entry, the call fails with an error naming that
    module, before any token is fetched. A call is never sent without a token.
  
  What each deployment must set (the values come from the owner or runway, the names are below):
  
  - `identity.service_tokens.issuer`: the ZITADEL issuer URL, the same as the bearer issuer.
  - The secret `IDENTITY_SERVICE_ACCOUNT_KEY`: the service account's ZITADEL key file (JSON). Set
    `identity.service_tokens.keySecret` to use another secret name.
  - `clients.audiences`: for each producer module the service calls, the project id of the product that serves it.
  - In ZITADEL, the service account's access token type must be JWT, because the receiving service checks the token
    against the issuer's public keys.

### Patch Changes

- c8998d9: Passkey sign-in (`passkey.challenge`, `passkey.verify`) is `Idempotency.Never`: a challenge is single-use and a
  verification answers session credentials, so neither is kept by the idempotency store or replayed.
- Updated dependencies [12f4836]
- Updated dependencies [82238da]
- Updated dependencies [1083617]
- Updated dependencies [6edeee4]
- Updated dependencies [a2c8821]
- Updated dependencies [a42a80c]
- Updated dependencies [12f4836]
- Updated dependencies [dee48f0]
  - @stackra/database@0.23.0
  - @stackra/tenancy@0.23.0
  - @stackra/ui@0.23.0
  - @stackra/clients@0.23.0
  - @stackra/actions@0.23.0
  - @stackra/outbox@0.23.0
  - @stackra/queue@0.23.0
  - @stackra/scheduler@0.23.0
  - @stackra/iam@0.23.0
  - @stackra/privacy@0.23.0
  - @stackra/scope@0.23.0
  - @stackra/query@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/events@0.23.0
  - @stackra/market-packs@0.23.0
  - @stackra/support@0.23.0
  - @stackra/transport@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [b394912]
- Updated dependencies [786848c]
- Updated dependencies [acbee14]
- Updated dependencies [227dd7a]
- Updated dependencies [940e198]
  - @stackra/database@0.22.0
  - @stackra/actions@0.22.0
  - @stackra/tenancy@0.22.0
  - @stackra/events@0.22.0
  - @stackra/outbox@0.22.0
  - @stackra/queue@0.22.0
  - @stackra/scheduler@0.22.0
  - @stackra/iam@0.22.0
  - @stackra/privacy@0.22.0
  - @stackra/scope@0.22.0
  - @stackra/clients@0.22.0
  - @stackra/query@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/ui@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/market-packs@0.22.0
  - @stackra/support@0.22.0
  - @stackra/transport@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Minor Changes

- 1073d9c: `IdpAdmin.installClaimsAction({ endpoint, timeoutSeconds? })` makes the provider add the Stackra claims to every
  token and userinfo answer. On ZITADEL it is an Actions v2 `restCall` target named `stackra-claims` that fails the token
  when the endpoint fails, plus the `preuserinfo` and `preaccesstoken` function executions. The first install answers the
  target's signing key once, and a later install repoints the target and answers none. `claimsActionResponse(claims)` is
  the endpoint's answer: `append_claims` for every `IDENTITY_CLAIMS` name, the realm included. `StackraClaims` types its
  input. The endpoint verifies each call with the existing `verifyZitadelSignature`.

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/database@0.21.0
  - @stackra/tenancy@0.21.0
  - @stackra/scheduler@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/clients@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/ui@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/events@0.21.0
  - @stackra/market-packs@0.21.0
  - @stackra/transport@0.21.0
  - @stackra/outbox@0.21.0
  - @stackra/queue@0.21.0
  - @stackra/iam@0.21.0
  - @stackra/privacy@0.21.0
  - @stackra/scope@0.21.0
  - @stackra/query@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Minor Changes

- cc87438: `actorOf(claims, principals)` turns a verified access token into the call's `Actor` (ADR 0209 decision 3,
  service-to-service calls). A token whose subject is a service account is the `service` actor of its principal, found
  through the new `ServicePrincipals` port (`bySubject`, answering a `ServicePrincipal`: a `svc_` id, the
  `<product>.<member>` key and the tenant), whatever other claims it carries. Any other token is a `user` actor read from
  `urn:stackra:user_id`, the new `urn:stackra:realm` claim (`IDENTITY_CLAIMS.realm`) and the membership matching the
  token's scope path. An unknown subject, a missing or mistyped claim, or a scope path outside the memberships is
  refused `unauthenticated`. `MemoryServicePrincipalsDriver` serves tests.

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [80d121b]
- Updated dependencies [a7b7e58]
- Updated dependencies [19a9222]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/database@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/clients@0.20.0
  - @stackra/outbox@0.20.0
  - @stackra/queue@0.20.0
  - @stackra/scheduler@0.20.0
  - @stackra/iam@0.20.0
  - @stackra/privacy@0.20.0
  - @stackra/scope@0.20.0
  - @stackra/tenancy@0.20.0
  - @stackra/query@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/ui@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/events@0.20.0
  - @stackra/market-packs@0.20.0
  - @stackra/transport@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

## 0.19.0

### Minor Changes

- 58a8fa5: Every write action's permission is at least L2 (STA-2096, owner decision 2026-11-04). gen refuses an action whose
  permission is L0 or L1 with `action_risk_below_write`. Raised: `collaboration.room.publish`, `media.upload.create`,
  `data_maintenance.synonym.create` and `.update`, `analytics.analytics_batch.ingest`, `consent.consent_snapshot.issue`,
  `identity.passkey.challenge`, `loyalty_kit.loyalty_account.enroll` to L2;
  `segments.segment.recompute` and `privacy.subject.export` to L2 (system); `loyalty_kit.loyalty_account.redeem` and
  `.stamp` to L3 (a points balance); `loyalty_kit.loyalty_account.expire` to L3 (system); `panel.view.share` to L2;
  `identity.passkey.verify` (it mints a session) and `identity.passkey.confirm` (it keeps a new key) to L4;
  `webhooks.webhook_delivery.send` (an external send) and `access_log.access_log_entry.purge` (it deletes for good) to L4
  (system).
- 0da5f7a: Step-up works out of the box (STA-340). `@stackra/identity` ships `IdentityStepUpCheckDriver`, the `identity` driver of
  the actions pipeline's `StepUpCheck` (`requireAssurance` with `IdentityConfig.stepUpMaxAgeMinutes`; a call without
  assurance is refused). gen binds it by default in every service that declares `@stackra/identity`; a host without
  identity binds none and its step-up actions still fail closed. `@stackra/actions/testing` adds
  `MemoryStepUpCheckDriver`, picked by `.useDrivers("memory")`: a test passes `assurance` at the declared level to
  `run`, and a call without it is refused `step_up_required`.

### Patch Changes

- 0e0de4f: Gen refuses a misshapen call. `checkCallShape` runs once per action or query in the manifest pass and refuses a query
  whose permission is L2 or above (`query_above_l1`), a query with `preconditions` (`query_precondition`), an action with
  `cache` (`action_cache`), an L3 or L4 action a user can call with no `stepUp` (`step_up_missing`) and a client write,
  an action with an endpoint or a tool, with no written `idempotency` (`idempotency_missing`). Each refusal carries its
  fix. Write `idempotency: Idempotency.Optional` on a client write that is safe to repeat: it is the default the
  pipeline already applies, and it now also sets the tool's `idempotentHint`.
  
  The actions pipeline asks `StepUpCheck` only when the caller is a user. A service, job, system or agent call carries
  no assurance, so an action that both users and services call can declare `stepUp` and its service callers keep
  working; a user call with no `StepUpCheck` bound still fails closed (ADR 0406 as amended).
  
  `identity.operator.bootstrap`, `identity.session.end_user` and `privacy.hold.release` declare
  `stepUp: AssuranceLevel.Aal2`, so a user call to them now needs a bound `StepUpCheck`. The client writes of identity,
  privacy, access-log, loyalty-kit, data-maintenance, media and collaboration that declared no idempotency write
  `Idempotency.Optional`; their manifests gain the `idempotency` entry and `idempotentHint: true`.
- 0e0de4f: Step-up for the L3 and L4 user actions STA-2096 raised (STA-340):
  
  - `@stackra/actions`: `stepUp` also takes `{ exempt: "first-factor-enrolment" }`, for which the pipeline asks no
    `StepUpCheck`; the action enforces its own rule.
  - `@stackra/gen`: refuses the exemption on any action outside `FIRST_FACTOR_ENROLMENT_ACTIONS`
    (`step_up_exemption_unlisted`).
  - `@stackra/identity`: `identity.passkey.confirm` takes the exemption. A first strong factor needs a fresh sign-in;
    once the user has one, a new passkey needs AAL2. Each enrolment is audited with `firstFactor`.
  - `@stackra/loyalty-kit`: `points.redeem` and `points.confirm_redemption` need AAL2 from a user. `points.earn_visit` is
    service-only and loses its `POST /loyalty/visits` endpoint: call it from the till or booking service.
- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [b59aa22]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [12f25aa]
- Updated dependencies [e5f5432]
- Updated dependencies [40fda23]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [dd9427a]
- Updated dependencies [4a23af8]
- Updated dependencies [fc845f4]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
- Updated dependencies [e5ac3d0]
- Updated dependencies [d2b3d22]
- Updated dependencies [eafb209]
- Updated dependencies [d22e767]
- Updated dependencies [e283a31]
- Updated dependencies [27f2b3f]
- Updated dependencies [15d8a1b]
- Updated dependencies [bc5a0ab]
  - @stackra/contracts@0.19.0
  - @stackra/actions@0.19.0
  - @stackra/queue@0.19.0
  - @stackra/iam@0.19.0
  - @stackra/tenancy@0.19.0
  - @stackra/privacy@0.19.0
  - @stackra/database@0.19.0
  - @stackra/config@0.19.0
  - @stackra/clients@0.19.0
  - @stackra/storage@0.19.0
  - @stackra/ui@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/events@0.19.0
  - @stackra/market-packs@0.19.0
  - @stackra/transport@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/outbox@0.19.0
  - @stackra/scheduler@0.19.0
  - @stackra/scope@0.19.0
  - @stackra/query@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- @stackra/scheduler@0.18.1
  - @stackra/privacy@0.18.1
  - @stackra/tenancy@0.18.1
  - @stackra/iam@0.18.1
  - @stackra/clients@0.18.1
  - @stackra/query@0.18.1
  - @stackra/actions@0.18.1
  - @stackra/database@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/ui@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/events@0.18.1
  - @stackra/market-packs@0.18.1
  - @stackra/support@0.18.1
  - @stackra/transport@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/outbox@0.18.1
  - @stackra/queue@0.18.1
  - @stackra/scope@0.18.1

## 0.18.0

### Patch Changes

- @stackra/scheduler@0.18.0
  - @stackra/privacy@0.18.0
  - @stackra/tenancy@0.18.0
  - @stackra/iam@0.18.0
  - @stackra/clients@0.18.0
  - @stackra/query@0.18.0
  - @stackra/actions@0.18.0
  - @stackra/database@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/ui@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/events@0.18.0
  - @stackra/market-packs@0.18.0
  - @stackra/support@0.18.0
  - @stackra/transport@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/outbox@0.18.0
  - @stackra/queue@0.18.0
  - @stackra/scope@0.18.0

## 0.17.2

### Patch Changes

- @stackra/scheduler@0.17.2
  - @stackra/privacy@0.17.2
  - @stackra/tenancy@0.17.2
  - @stackra/iam@0.17.2
  - @stackra/clients@0.17.2
  - @stackra/query@0.17.2
  - @stackra/actions@0.17.2
  - @stackra/database@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/ui@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/events@0.17.2
  - @stackra/market-packs@0.17.2
  - @stackra/support@0.17.2
  - @stackra/transport@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/outbox@0.17.2
  - @stackra/queue@0.17.2
  - @stackra/scope@0.17.2

## 0.17.1

### Patch Changes

- Updated dependencies [0b917cf]
  - @stackra/market-packs@0.17.1
  - @stackra/iam@0.17.1
  - @stackra/query@0.17.1
  - @stackra/privacy@0.17.1
  - @stackra/clients@0.17.1
  - @stackra/actions@0.17.1
  - @stackra/database@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/ui@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/events@0.17.1
  - @stackra/support@0.17.1
  - @stackra/transport@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/outbox@0.17.1
  - @stackra/queue@0.17.1
  - @stackra/scheduler@0.17.1
  - @stackra/scope@0.17.1
  - @stackra/tenancy@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/clients@0.17.0
  - @stackra/database@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/ui@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/events@0.17.0
  - @stackra/market-packs@0.17.0
  - @stackra/support@0.17.0
  - @stackra/transport@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/outbox@0.17.0
  - @stackra/queue@0.17.0
  - @stackra/scheduler@0.17.0
  - @stackra/iam@0.17.0
  - @stackra/privacy@0.17.0
  - @stackra/scope@0.17.0
  - @stackra/tenancy@0.17.0
  - @stackra/query@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/scheduler@0.16.0
  - @stackra/query@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/clients@0.16.0
  - @stackra/database@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/ui@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/events@0.16.0
  - @stackra/market-packs@0.16.0
  - @stackra/outbox@0.16.0
  - @stackra/queue@0.16.0
  - @stackra/iam@0.16.0
  - @stackra/privacy@0.16.0
  - @stackra/scope@0.16.0
  - @stackra/tenancy@0.16.0
  - @stackra/transport@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [0b0cf51]
  - @stackra/outbox@0.15.0
  - @stackra/privacy@0.15.0
  - @stackra/scope@0.15.0
  - @stackra/iam@0.15.0
  - @stackra/tenancy@0.15.0
  - @stackra/clients@0.15.0
  - @stackra/query@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/database@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/ui@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/events@0.15.0
  - @stackra/market-packs@0.15.0
  - @stackra/support@0.15.0
  - @stackra/transport@0.15.0
  - @stackra/validation@0.15.0
  - @stackra/queue@0.15.0
  - @stackra/scheduler@0.15.0

## 0.14.4

### Patch Changes

- @stackra/query@0.14.4
  - @stackra/privacy@0.14.4
  - @stackra/clients@0.14.4
  - @stackra/iam@0.14.4
  - @stackra/actions@0.14.4
  - @stackra/database@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/ui@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/events@0.14.4
  - @stackra/market-packs@0.14.4
  - @stackra/support@0.14.4
  - @stackra/transport@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/outbox@0.14.4
  - @stackra/queue@0.14.4
  - @stackra/scheduler@0.14.4
  - @stackra/scope@0.14.4
  - @stackra/tenancy@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/clients@0.14.3
  - @stackra/database@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/ui@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/events@0.14.3
  - @stackra/market-packs@0.14.3
  - @stackra/support@0.14.3
  - @stackra/transport@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/outbox@0.14.3
  - @stackra/queue@0.14.3
  - @stackra/scheduler@0.14.3
  - @stackra/iam@0.14.3
  - @stackra/privacy@0.14.3
  - @stackra/scope@0.14.3
  - @stackra/tenancy@0.14.3
  - @stackra/query@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/clients@0.14.2
  - @stackra/database@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/ui@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/events@0.14.2
  - @stackra/market-packs@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/outbox@0.14.2
  - @stackra/queue@0.14.2
  - @stackra/scheduler@0.14.2
  - @stackra/iam@0.14.2
  - @stackra/privacy@0.14.2
  - @stackra/scope@0.14.2
  - @stackra/tenancy@0.14.2
  - @stackra/query@0.14.2
  - @stackra/transport@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/clients@0.14.1
  - @stackra/database@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/ui@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/events@0.14.1
  - @stackra/market-packs@0.14.1
  - @stackra/support@0.14.1
  - @stackra/transport@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/outbox@0.14.1
  - @stackra/queue@0.14.1
  - @stackra/scheduler@0.14.1
  - @stackra/iam@0.14.1
  - @stackra/privacy@0.14.1
  - @stackra/scope@0.14.1
  - @stackra/tenancy@0.14.1
  - @stackra/query@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/clients@0.14.0
  - @stackra/database@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/ui@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/events@0.14.0
  - @stackra/market-packs@0.14.0
  - @stackra/support@0.14.0
  - @stackra/transport@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/outbox@0.14.0
  - @stackra/queue@0.14.0
  - @stackra/scheduler@0.14.0
  - @stackra/iam@0.14.0
  - @stackra/privacy@0.14.0
  - @stackra/scope@0.14.0
  - @stackra/tenancy@0.14.0
  - @stackra/query@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/clients@0.13.0
  - @stackra/database@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/ui@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/events@0.13.0
  - @stackra/market-packs@0.13.0
  - @stackra/support@0.13.0
  - @stackra/transport@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/outbox@0.13.0
  - @stackra/queue@0.13.0
  - @stackra/scheduler@0.13.0
  - @stackra/iam@0.13.0
  - @stackra/privacy@0.13.0
  - @stackra/scope@0.13.0
  - @stackra/tenancy@0.13.0
  - @stackra/query@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/clients@0.12.0
  - @stackra/database@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/ui@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/events@0.12.0
  - @stackra/market-packs@0.12.0
  - @stackra/support@0.12.0
  - @stackra/transport@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/outbox@0.12.0
  - @stackra/queue@0.12.0
  - @stackra/scheduler@0.12.0
  - @stackra/iam@0.12.0
  - @stackra/privacy@0.12.0
  - @stackra/scope@0.12.0
  - @stackra/tenancy@0.12.0
  - @stackra/query@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/clients@0.11.1
  - @stackra/database@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/ui@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/events@0.11.1
  - @stackra/market-packs@0.11.1
  - @stackra/support@0.11.1
  - @stackra/transport@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/outbox@0.11.1
  - @stackra/queue@0.11.1
  - @stackra/scheduler@0.11.1
  - @stackra/iam@0.11.1
  - @stackra/privacy@0.11.1
  - @stackra/scope@0.11.1
  - @stackra/tenancy@0.11.1
  - @stackra/query@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/clients@0.11.0
  - @stackra/database@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/ui@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/events@0.11.0
  - @stackra/market-packs@0.11.0
  - @stackra/support@0.11.0
  - @stackra/transport@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/outbox@0.11.0
  - @stackra/queue@0.11.0
  - @stackra/scheduler@0.11.0
  - @stackra/iam@0.11.0
  - @stackra/privacy@0.11.0
  - @stackra/scope@0.11.0
  - @stackra/tenancy@0.11.0
  - @stackra/query@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
- Updated dependencies [aea9b1d]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/database@0.10.0
  - @stackra/scheduler@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/clients@0.10.0
  - @stackra/ui@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/market-packs@0.10.0
  - @stackra/outbox@0.10.0
  - @stackra/queue@0.10.0
  - @stackra/privacy@0.10.0
  - @stackra/scope@0.10.0
  - @stackra/tenancy@0.10.0
  - @stackra/query@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/container@0.10.0
  - @stackra/events@0.10.0
  - @stackra/transport@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/iam@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Minor Changes

- 378f6a6: `DeviceSession` (the SecurityPage's signed-in session row, from the `AccountSecurity` port) is renamed `AccountSession`,
  so it no longer shares a name with `@stackra/native-spotlight`'s `DeviceSession`.

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [681d01a]
- Updated dependencies [2e43c48]
- Updated dependencies [681d01a]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/clients@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/ui@0.9.0
  - @stackra/container@0.9.0
  - @stackra/scheduler@0.9.0
  - @stackra/database@0.9.0
  - @stackra/queue@0.9.0
  - @stackra/tenancy@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/events@0.9.0
  - @stackra/market-packs@0.9.0
  - @stackra/outbox@0.9.0
  - @stackra/iam@0.9.0
  - @stackra/privacy@0.9.0
  - @stackra/scope@0.9.0
  - @stackra/query@0.9.0
  - @stackra/transport@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [928dcc0]
- Updated dependencies [7dd35b3]
  - @stackra/database@0.8.0
  - @stackra/container@0.8.0
  - @stackra/scheduler@0.8.0
  - @stackra/outbox@0.8.0
  - @stackra/queue@0.8.0
  - @stackra/iam@0.8.0
  - @stackra/privacy@0.8.0
  - @stackra/scope@0.8.0
  - @stackra/tenancy@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/clients@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/ui@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/events@0.8.0
  - @stackra/market-packs@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/query@0.8.0
  - @stackra/transport@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- @stackra/scheduler@0.7.1
  - @stackra/privacy@0.7.1
  - @stackra/tenancy@0.7.1
  - @stackra/iam@0.7.1
  - @stackra/clients@0.7.1
  - @stackra/query@0.7.1
  - @stackra/actions@0.7.1
  - @stackra/database@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/ui@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/events@0.7.1
  - @stackra/market-packs@0.7.1
  - @stackra/support@0.7.1
  - @stackra/transport@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/outbox@0.7.1
  - @stackra/queue@0.7.1
  - @stackra/scope@0.7.1

## 0.7.0

### Minor Changes

- 1f5bf76: `SignIn` on React Native, in `@stackra/identity/native`: the identity kit's sign-in card (ADR 0504) with the same props
  as the web block, so one login configuration drives both. It shows the tenant's providers, an email and password form
  whose return key submits, "remember me", the forgotten-password and sign-up links, and an announced error; every word
  comes from the host in `labels`. It signs nobody in itself: the host starts a provider through the Expo drivers. The
  showcase lists it for native as well as web.
- 1f5bf76: The identity kit's web blocks (ADR 0504) in `@stackra/identity/react`: `SessionGate` (shows content to a signed-in
  user at the assurance level asked for), `AccountMenu`, `StepUpDialog` (runs the existing `stepUpSignIn`),
  `PasswordPolicyChecklist`, `PasswordReset`, `SignUp` and `SecurityPage`. The new `AccountSecurity` client port in
  `./contracts` feeds the security page (passkeys, second factors, device sessions, password), with
  `MemoryAccountSecurityDriver` in `./testing`; a refused change opens the step-up dialog and retries. The session user
  now carries the `assurance` level its sign-in reached. Every word comes from the host in `labels`; the showcase lists
  the seven blocks under Blocks.

### Patch Changes

- Updated dependencies [1f5bf76]
- Updated dependencies [1f5bf76]
  - @stackra/iam@0.7.0
  - @stackra/tenancy@0.7.0
  - @stackra/clients@0.7.0
  - @stackra/privacy@0.7.0
  - @stackra/query@0.7.0
  - @stackra/actions@0.7.0
  - @stackra/database@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/ui@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/events@0.7.0
  - @stackra/market-packs@0.7.0
  - @stackra/support@0.7.0
  - @stackra/transport@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/outbox@0.7.0
  - @stackra/queue@0.7.0
  - @stackra/scheduler@0.7.0
  - @stackra/scope@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/clients@0.6.1
  - @stackra/database@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/ui@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/events@0.6.1
  - @stackra/market-packs@0.6.1
  - @stackra/support@0.6.1
  - @stackra/transport@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/outbox@0.6.1
  - @stackra/queue@0.6.1
  - @stackra/scheduler@0.6.1
  - @stackra/iam@0.6.1
  - @stackra/privacy@0.6.1
  - @stackra/scope@0.6.1
  - @stackra/tenancy@0.6.1
  - @stackra/query@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [fb29d41]
- Updated dependencies [e250d4f]
- Updated dependencies [c64a55d]
- Updated dependencies [d53d9d3]
- Updated dependencies [712fb89]
  - @stackra/database@0.6.0
  - @stackra/iam@0.6.0
  - @stackra/tenancy@0.6.0
  - @stackra/ui@0.6.0
  - @stackra/queue@0.6.0
  - @stackra/outbox@0.6.0
  - @stackra/scheduler@0.6.0
  - @stackra/privacy@0.6.0
  - @stackra/scope@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/clients@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/events@0.6.0
  - @stackra/market-packs@0.6.0
  - @stackra/support@0.6.0
  - @stackra/transport@0.6.0
  - @stackra/validation@0.6.0
  - @stackra/query@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [4fa949b]
  - @stackra/database@0.5.1
  - @stackra/outbox@0.5.1
  - @stackra/queue@0.5.1
  - @stackra/scheduler@0.5.1
  - @stackra/iam@0.5.1
  - @stackra/privacy@0.5.1
  - @stackra/scope@0.5.1
  - @stackra/tenancy@0.5.1
  - @stackra/clients@0.5.1
  - @stackra/query@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/ui@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/events@0.5.1
  - @stackra/market-packs@0.5.1
  - @stackra/support@0.5.1
  - @stackra/transport@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [104d9f4]
- Updated dependencies [d7f72d3]
  - @stackra/tenancy@0.5.0
  - @stackra/ui@0.5.0
  - @stackra/clients@0.5.0
  - @stackra/iam@0.5.0
  - @stackra/privacy@0.5.0
  - @stackra/query@0.5.0
  - @stackra/actions@0.5.0
  - @stackra/database@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/events@0.5.0
  - @stackra/market-packs@0.5.0
  - @stackra/support@0.5.0
  - @stackra/transport@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/outbox@0.5.0
  - @stackra/queue@0.5.0
  - @stackra/scheduler@0.5.0
  - @stackra/scope@0.5.0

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
- Updated dependencies [4f3f1ed]
- Updated dependencies [e070131]
- Updated dependencies [d675b4d]
- Updated dependencies [3df2c07]
- Updated dependencies [2d6bb63]
- Updated dependencies [7dc74f6]
- Updated dependencies [d9bf3c2]
- Updated dependencies [90f55b1]
- Updated dependencies [1c22c33]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [79dc807]
- Updated dependencies [bb08f25]
- Updated dependencies [1856ee0]
- Updated dependencies [70e6c17]
- Updated dependencies [5fc0db7]
- Updated dependencies [36dbd49]
- Updated dependencies [8d29426]
- Updated dependencies [b970c98]
- Updated dependencies [58c7da9]
- Updated dependencies [1856ee0]
- Updated dependencies [dedaa81]
- Updated dependencies [a7eaed4]
- Updated dependencies [149ca06]
- Updated dependencies [1567384]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/scope@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/database@0.4.0
  - @stackra/tenancy@0.4.0
  - @stackra/queue@0.4.0
  - @stackra/container@0.4.0
  - @stackra/events@0.4.0
  - @stackra/iam@0.4.0
  - @stackra/outbox@0.4.0
  - @stackra/market-packs@0.4.0
  - @stackra/support@0.4.0
  - @stackra/ui@0.4.0
  - @stackra/clients@0.4.0
  - @stackra/scheduler@0.4.0
  - @stackra/privacy@0.4.0
  - @stackra/query@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/transport@0.4.0

## 0.3.0

### Minor Changes

- 4a6abd7: Add the module UI kits (ADR 0504): each module's `./react` entry ships its domain blocks on `@stackra/ui`, every word
  and value in props. `@stackra/ai/react`: `ChatSurface`. `@stackra/pricing/react`: `PricingTable`.
  `@stackra/payments/react`: `Cart` and `Checkout`. `@stackra/identity/react`: `SignIn`. `@stackra/experience/react`:
  `FeatureSection` and `CtaSection`.

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- 895a526: <!-- Purpose: release note for `optionalRequires`. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0025; STA-1722. -->
  
  `library({ optionalRequires })` rewrites a native entry's shimmed `__require("expo-…")` of a listed optional peer back
  to a literal `require` call, so Metro sees and bundles the peer; 0.2.0's `native.mjs` called it through the
  `__require` shim, which Metro never resolves, so haptics, clipboard, pickers, video and Apple sign-in stayed off. Any
  other `require` in a chunk fails the build.
- Updated dependencies [a60f4e9]
- Updated dependencies [c4443b5]
- Updated dependencies [b00096a]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
- Updated dependencies [be75ede]
- Updated dependencies [e6a582a]
- Updated dependencies [895a526]
- Updated dependencies [a60f4e9]
- Updated dependencies [a60f4e9]
- Updated dependencies [f05c8e5]
- Updated dependencies [a60f4e9]
- Updated dependencies [9ed272a]
- Updated dependencies [6484453]
  - @stackra/actions@0.3.0
  - @stackra/database@0.3.0
  - @stackra/clients@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/events@0.3.0
  - @stackra/iam@0.3.0
  - @stackra/market-packs@0.3.0
  - @stackra/outbox@0.3.0
  - @stackra/privacy@0.3.0
  - @stackra/query@0.3.0
  - @stackra/queue@0.3.0
  - @stackra/scheduler@0.3.0
  - @stackra/scope@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/support@0.3.0
  - @stackra/tenancy@0.3.0
  - @stackra/transport@0.3.0
  - @stackra/ui@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Minor Changes

- a167045: Let a user delete their own account from inside the app (App Store Review Guideline 5.1.1(v), Google Play, STA-1567).
  `@stackra/identity/node` adds `DeleteMyAccountAction` (`identity.account_deletion.request@1`, step-up `aal2`, the
  caller's own account only), `CancelAccountDeletionAction`, `ShowAccountDeletionQuery`, the hourly system job
  `EraseDueAccountsAction` and `AccountDeletionPermissions`. A deletion waits `IdentityConfig.accountDeletionGraceDays`
  (30 by default) in the new `AccountDeletions` store (`PostgresAccountDeletionsDriver` over `identity.account_deletions`,
  migration `identity.0001`; `MemoryAccountDeletionsDriver`), then the per-scope job queues privacy's `EraseSubjectAction`
  unless a legal hold names the subject (a held one is pushed back a day); `SubjectErased` then ends the provider sessions and removes
  the provider user. Events `identity.account_deletion.{scheduled,cancelled,started}.v1`. Client halves:
  `useAccountDeletion` (`./react`) and `useAccountDeletionSheet` (`./native`, with the device check), with the
  `identity.ui.account_deletion` lang keys in seven locales (`./assets/*`). `@stackra/privacy/contracts` adds the
  `SubjectHolds` port and `./node` adds its `PostgresSubjectHoldsDriver`. New dependency of identity: `@stackra/database`.
- 48be198: Serve the BFF's sign-in from `./node`: `BffService` answers `GET login` (OIDC authorization code with PKCE, state,
  nonce and verifier sealed in a short-lived `__Host-` cookie), `GET callback` (state, code exchange and ID token checks,
  then the `HttpOnly; Secure; SameSite=Lax; Path=/` session cookie), `GET session` and `POST logout`, which ends the
  provider session server-side through `IdpAdmin.endSession`, clears the cookie and answers the provider's end-session
  URL. Return URLs are limited to `BffConfig.returnOrigins`. New `BffConfig` (key `bff`, with `BffOptions` and
  `BffConfig$`) holding the callback URL, return origins, cookie name and lifetimes, and the `IDENTITY_BFF_CLIENT_SECRET`
  and `IDENTITY_BFF_COOKIE_KEY` secrets by name (STA-1566). `BffService.sessionOf(request)` reads the session cookie for a
  host's raw endpoint that turns it into the call's actor, and `BffSessionStoreDriver.signOut` now leaves for the
  `redirectTo` the logout answers, so the provider's browser session ends too.
- 7487ba8: Add the session list and "sign out everywhere" (STA-1580). `IdpAdmin.listSessions(userId)` answers a user's live
  provider sessions as the new `IdpSession` (id, `createdAt`, `lastActiveAt`, the device's `userAgent`), through the v2
  session search in `ZitadelIdpAdminDriver` and in `MemoryIdpAdminDriver` (`openSession(userId, userAgent?)`).
  `@stackra/identity/node` adds `ListMySessionsQuery`, `EndMySessionAction` (refuses a session that is not the caller's
  as `NotFoundError`), `EndAllMySessionsAction` and the audited admin `EndUserSessionsAction`, with `SessionPermissions`
  (ADR 0462) and their schemas. A driver of `IdpAdmin` outside this package must add `listSessions`.
- d37c08f: Add Sign in with Apple (App Store guideline 4.8). `SocialProvider.Apple` is offered by `signInProvidersOf` in every
  market once `externalProviders.apple` names ZITADEL's Apple provider, and `externalSignIn("apple", …)` sends the hosted
  sign-in there. `./contracts` adds the `AppleSignIn` port with `AppleSignInRefusal`, `AppleCredential` and
  `AppleSignInResult`; `./native` adds `ExpoAppleSignInDriver`, which requires `expo-apple-authentication` (a new optional peer, `catalog:mobile`) on use and
  throws an error naming it when the app has not installed it. Labels ship in `assets/lang` in seven locales.
- f7ae148: Add `ZitadelAuthEventsService` (STA-1579): the receiver of a ZITADEL Actions v2 event target that verifies the
  `ZITADEL-Signature` HMAC over the raw body and writes sign-in, failed sign-in, second-factor, lockout and sign-out
  events into the audit hash chain through the `AuditTrail` port, mapped by the new `IdpAuthEvent` enum. Add
  `IdpAdminConfig.eventsSigningKey` (the `IDENTITY_IDP_EVENTS_SIGNING_KEY` secret).
- 5fa1a15: Add the operator bootstrap (STA-1586): `BootstrapOperatorAction` (`identity.operator.bootstrap@1`,
  `POST /platform/operators/bootstrap`) gives the user with an email a role (`owner` by default) at the platform node
  once, through `@stackra/iam/contracts`' `RoleGrants`, with `dryRun` and the `OperatorBootstrapOutcome` codes
  (`granted`, `already_granted`, `would_grant`, `not_found`). `OperatorPermissions.bootstrap` is L4 and system-held, so
  only a service principal acting for no one can call it. `IdpAdmin` gains the abstract `findStackraUserId(email)`
  (ZITADEL: a v2 user search on the email, then the `stackra_user_id` metadata; the memory driver keeps each user's
  email): a custom `IdpAdmin` driver must implement it.

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [b5141fe]
- Updated dependencies [cfdcdf8]
- Updated dependencies [2d5a888]
- Updated dependencies [a167045]
- Updated dependencies [1a9259b]
- Updated dependencies [5fa1a15]
- Updated dependencies [9085c41]
  - @stackra/actions@0.2.0
  - @stackra/privacy@0.2.0
  - @stackra/database@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/iam@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/transport@0.2.0
  - @stackra/clients@0.2.0
  - @stackra/outbox@0.2.0
  - @stackra/queue@0.2.0
  - @stackra/scheduler@0.2.0
  - @stackra/scope@0.2.0
  - @stackra/tenancy@0.2.0
  - @stackra/query@0.2.0
  - @stackra/market-packs@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/events@0.2.0
  - @stackra/support@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 8377336: Add the `IdpAdmin` port (users, machine users, ending sessions, the OAuth device flow, login policy) with
  `ZitadelIdpAdminDriver`, configured by `IdpAdminConfig` (the managed or own ZITADEL URL and the
  `IDENTITY_IDP_ADMIN_TOKEN` secret), and `MemoryIdpAdminDriver` (STA-834). Add API-key verification by hash: the
  `ApiKeyStore` port, `hashApiKey`, `ApiKeyVerifierService` and `MemoryApiKeyStoreDriver` (STA-835, ADR 0410).
- 1c230bd: `LoginPolicy` gains optional `externalProviderIds` and `secondFactors` (new `IdpSecondFactor` enum); the ZITADEL
  `IdpAdmin` driver brings an organisation's login-policy providers and second factors to exactly the listed ones, and the
  memory driver keeps a list a later policy leaves out. The infra-identity README names the `identity` machine's roles and
  its token as `IDENTITY_IDP_ADMIN_TOKEN`. STA-1263.
- 2787c1e: Add `@stackra/identity`: `IdentityConfig` with its shipped schema, `AuthFlow` and `SessionStatus`, the `SessionStore`
  port with the BFF cookie and PKCE drivers, `SessionService` with the session claims mapping (the scope claim is
  `@stackra/scope`'s `SCOPE_PATH_CLAIM`), which also keeps `@stackra/iam`'s permission snapshot, the `ClientSession` and
  memory `IdentityResolver` drivers, the `OfflineSession` driver through which a revoked session wipes and locks the
  offline stores of `@stackra/query`, `useSession` in `./react`, and `fakeSession` and `fakeIdentity` in `./testing`.
- 0006947: Add the server half of passkeys and end an erased subject's sessions (STA-1538, STA-1543). `IdpAdmin` gains
  `findUserId` (the provider user of a `usr_` id, kept as the `stackra_user_id` metadata `createUser` now writes from
  `IdpUserInput.stackraUserId`), `startPasskeySignIn` and `finishPasskeySignIn` (a ZITADEL v2 session with a `webAuthN`
  challenge and its check) and `startPasskeyRegistration` and `finishPasskeyRegistration` (the v2 user passkey
  endpoints); the ZITADEL and memory drivers implement them. A custom `IdpAdmin` driver must implement the five new
  methods. The new `./node` entry ships `ChallengePasskeyAction`, `VerifyPasskeyAction`, `RegisterPasskeyAction` and
  `ConfirmPasskeyAction` with `PasskeyPermissions` and their schemas, and `EndErasedSubjectSessionsListener`, which ends
  every provider session of the subject of @stackra/privacy's `SubjectErased` and then removes its provider user (it takes
  a `Logger` and warns when the provider has no user for the subject). `signInWithPasskey` and `registerPasskey`
  in `.` wire a `Passkeys` driver (`ExpoPasskeysDriver` on a phone) to those actions.
- 0f96a66: Add the `Passkeys` port (`./contracts`) for the device step of a passkey registration or sign-in against the identity
  provider, with `PasskeyRefusal` and the WebAuthn option and credential types; `MemoryPasskeysDriver` (`.`) for tests
  and web, and `ExpoPasskeysDriver` (`./native`) over `react-native-passkey` (iOS 15+, Android 9+), mapping its errors
  to refusals (STA-1538). New optional peer: `react-native-passkey`.
- e3be0c3: Add API-key last use (`ApiKeyRecord.lastUsedAt`, `ApiKeyStore.recordUse` with a no-op default, written by
  `ApiKeyVerifierService` when older than the new `IdentityConfig.apiKeyLastUsedSeconds`), `IdpAdmin.listAuthMethods`
  (enrolled methods as RFC 8176 `amr` codes, on the ZITADEL and memory drivers) for the security page's MFA enrolment
  list, and the `AutomationPrincipals` port with `MemoryAutomationPrincipalsDriver` so an automation runs as its own
  principal (ADR 0153 decision 2). STA-1264.
- 391f64d: Add step-up (`AssuranceLevel`, `assuranceOf`, `requireAssurance`, `stepUpSignIn`, `StepUpRequiredError`) and sign-in
  options on `SessionStore.signIn` and `SessionService.signIn`; external identity providers per market from the market
  pack (`signInProvidersOf`, `externalSignIn`); the `./native` (`ExpoSignInBrowserDriver`) and `./desktop`
  (`ElectronSignInBrowserDriver`) entries; staff PIN quick-switch and manager override (`StaffPinService`, the
  `StaffPinStore` port with storage and memory drivers); publishable, origin-bound API keys (`ApiKeyKind`, `mintApiKey`,
  `parseApiKey`, `checkPublishableKey`, `isOriginAllowed`); a guardian acting for a minor (`GuardianActingService`, the
  `Guardianship` port); and the KYC and KYB `Verification` port with `VerificationService`, which picks providers from
  market-pack data. `IdentityConfig` gains the settings these read.
- 2bf1a5d: `./testing` gains `runVerificationCase(driver, case)` with `VerificationCase` and `VerificationCaseResult`: the
  recorded-fixture harness for `Verification` drivers. It checks a driver's answer against the recorded status, reasons
  and provider reference and against the port's rules (supported kind, `verification_unavailable` on an outage, snake_case
  reasons, none when verified, a valid `checkedAt`, no subject fact echoed back). The KYC and KYB vendor drivers are OS
  integrations code (ADR 0443 decision 7) and run their recorded cases through it, marked certification pending until a
  sandbox run passes (owner decision D3, stackra-58, STA-1052).
- eb2628a: Add the login directory writer (ADR 0451, STA-752): `loginDirectoryPrefix`, `LoginDirectoryStore`, `LoginIdentifierKind`,
  `LoginIdentifier` and `LoginDirectoryKey` in `./contracts`; `LoginDirectoryWriterService`, `LoginDirectoryConfig` (with
  `LoginDirectoryConfig$` and `LoginDirectoryOptions`, key `login_directory`, secret `IDENTITY_LOGIN_DIRECTORY_KEY`) and
  `MemoryLoginDirectoryStoreDriver` in `.`.
- a681685: `AssuranceLevel` and `MeterKind` have one home, `@stackra/contracts` (STA-1383). Breaking: `@stackra/actions/contracts`
  and `@stackra/identity` no longer export `AssuranceLevel`, and `@stackra/actions` and `@stackra/model` no longer export
  `MeterKind`; import both from `@stackra/contracts`. The codes are unchanged.
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- fd13f0e: Import the shared helpers from `@stackra/support` and delete the local copies (stackra-224): notifications
  (`base64url`, `htmlToText`), webhooks and licensing (`decodeBase64`; licensing also `isRecord`), rules (`isRecord`),
  data-transfer and identity (`crc32`), documents and experience (`escapeHtml`; experience's `./edge` and `./server`
  re-export support's), experience (`htmlToText`: the text part now has a blank line after each block, as notifications'
  did), seo and brand-kit (`escapeXml`; brand-kit now refuses a control character), market-packs (`canonicalJson`: the
  one canonical form, so integer-like keys sort as text), gen (`snakeCase`, `kebabCase`, `camelCase`, `pascalCase`),
  panel (`snakeCase`), calendar (`ageOn`, re-exported beside `LeapBirthday`) and identity (`ageOn`). Identity's
  `ActForOptions` gains `leapBirthday` (the market pack's 29 February rule; `march_1` when absent, the earlier
  behaviour). New dependency for each except licensing: `@stackra/support`.
- c7e6988: Add verification to the `ProviderResolver` capabilities (ADR 0376 decision 1 Note, STA-1282): `candidates` takes
  `pin` to keep one mode only, `VerificationUse` (`platform` or `tenant`) on `VerificationRequest`, the
  `VerificationCandidate` type and `VerificationService#verifyThrough`, which runs a platform check only through
  platform Connections and a tenant check through the tenant's own Connection first. `VerificationResult` gains `mode`.
- d19a3d5: The BFF session store sends the CSRF header on every credentialed call (STA-1385). New `IdentityConfig.csrfHeader`
  (default `x-stackra-csrf`, lower case), which must equal the API's `app.csrf.headerName`, so @stackra/app's
  `CsrfGuard` lets a cookie-bearing sign-out through.

### Patch Changes

- 51d83d1: `MemoryIdpAdminDriver.finishPasskeySignIn` now takes the device's credential as its second argument, as the
  `IdpAdmin` port declares, so a caller holding the memory driver passes the same arguments as against ZITADEL.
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
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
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
- Updated dependencies [0abe92d]
- Updated dependencies [bc4acfc]
- Updated dependencies [0202770]
- Updated dependencies [2787c1e]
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
- Updated dependencies [fb93026]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [3a9eb7e]
- Updated dependencies [cc8db5e]
- Updated dependencies [e7a388a]
- Updated dependencies [2787c1e]
- Updated dependencies [0a38324]
- Updated dependencies [6f2c1f7]
- Updated dependencies [67aa168]
- Updated dependencies [82a533d]
- Updated dependencies [2787c1e]
- Updated dependencies [3312ef3]
- Updated dependencies [f0c9f64]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [c21a223]
- Updated dependencies [c1818fd]
- Updated dependencies [b88a78d]
- Updated dependencies [38ef655]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [9fc14fd]
- Updated dependencies [09080ac]
- Updated dependencies [0a20a9f]
- Updated dependencies [2787c1e]
- Updated dependencies [3d34a5d]
- Updated dependencies [0cfb47a]
- Updated dependencies [ca89a64]
- Updated dependencies [a7b4dd1]
- Updated dependencies [738ba15]
- Updated dependencies [dc490c0]
- Updated dependencies [0e7eb1f]
- Updated dependencies [e7a388a]
- Updated dependencies [2d7233c]
- Updated dependencies [2787c1e]
- Updated dependencies [6912039]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [074d3e8]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [37e1aa8]
- Updated dependencies [f746759]
- Updated dependencies [ca44233]
- Updated dependencies [376a093]
- Updated dependencies [93fa8f1]
- Updated dependencies [89548ea]
- Updated dependencies [2787c1e]
- Updated dependencies [a31d463]
- Updated dependencies [62a97c0]
- Updated dependencies [47554e7]
- Updated dependencies [fd13f0e]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [c3ff8a7]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [a45c902]
- Updated dependencies [2c0ea71]
- Updated dependencies [2787c1e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/events@0.1.0
  - @stackra/outbox@0.1.0
  - @stackra/clients@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/privacy@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/iam@0.1.0
  - @stackra/market-packs@0.1.0
  - @stackra/query@0.1.0
  - @stackra/scope@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/support@0.1.0
  - @stackra/tenancy@0.1.0
  - @stackra/transport@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
