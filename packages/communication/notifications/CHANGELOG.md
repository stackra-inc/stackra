# @stackra/notifications

## 0.39.0

### Patch Changes

- @stackra/clients@0.39.0
  - @stackra/money@0.39.0
  - @stackra/integrations@0.39.0
  - @stackra/assets@0.39.0
  - @stackra/database@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/events@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/support@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/outbox@0.39.0
  - @stackra/csp@0.39.0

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

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
  - @stackra/support@0.38.0
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/money@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/integrations@0.38.0
  - @stackra/clients@0.38.0
  - @stackra/assets@0.38.0
  - @stackra/database@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/events@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/outbox@0.38.0
  - @stackra/csp@0.38.0

## 0.37.1

### Patch Changes

- @stackra/clients@0.37.1
  - @stackra/money@0.37.1
  - @stackra/integrations@0.37.1
  - @stackra/assets@0.37.1
  - @stackra/database@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/events@0.37.1
  - @stackra/i18n@0.37.1
  - @stackra/support@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/outbox@0.37.1
  - @stackra/csp@0.37.1

## 0.37.0

### Minor Changes

- 40bf455: Add `AppServicesMailTransportDriver`, the `app_services` `MailTransport` (STA-3635): an app hosted on a platform
  (a member app on Workers for Platforms) sends each mail through the platform's app-services route
  (`POST <appServicesUrl>/api/app-services/email/send`) with plain `fetch`, so it runs on workerd and holds no provider
  key or SDK. The platform adds the app's identity and chooses the provider behind the route.
  
  - New config fields on `NotificationsConfig`: `appServicesUrl` (empty by default; the driver fails closed while it is
    empty), `appServicesMailKind` (`notification`) and `appServicesTimeoutMs` (10 seconds).
  - The delivery's idempotency key is sent as `Idempotency-Key`, so a retried job never sends twice.
  - Copies, attachments and headers other than the platform's own `List-Unsubscribe` ones are refused with
    `MailFeatureUnsupportedError`; a held address is `RecipientSuppressedError`; outages are `ProviderUnavailableError`
    and other refusals `ProviderRefusedError` with the platform's code only.
- 08001f2: A service can send through `Notifier` without hosting `@stackra/identity` and `@stackra/privacy` (STA-3601). The
  `notifications` driver no longer injects `IdentityResolver`: it reads each recipient's language through the new
  `RecipientLocales` port (`./contracts`), and config `notifications.localeDriver` picks its driver:
  
  - `identity` (the default, `IdentityRecipientLocalesDriver` in `.`) asks the host's `IdentityResolver`, as the driver
    did before, so a host that binds identity keeps each reader's language and nothing changes for it;
  - `default_locale` (`DefaultLocaleRecipientLocalesDriver` in `.`) asks nothing and writes every mail in the member's
    default locale, so a service whose identity is served remotely binds no `IdentityResolver` and so hosts neither
    identity nor privacy (today 21 actions and 4 migrations between them).
  
  Set `notifications.localeDriver: default_locale` in the service's runway config, beside `driver: notifications` in
  every environment that selects that driver, to send without identity. A host that constructs
  `NotificationsNotifierDriver` by hand passes a `RecipientLocales` driver as its last argument
  (`new IdentityRecipientLocalesDriver(identity)`) where it passed the `IdentityResolver`.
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

- de37cec: `stackra gen` now wires notifications end to end (STA-3602). For each notification whose `recipients` parameter is an
  event, it writes `<Name>NotificationListener` to `#stackra/notifications` (`.stackra/gen/notifications.ts`), binds it in
  the wiring with the `Notifier` port and the notification, and subscribes it to that event in `#stackra/registrations`;
  a trigger from another service gets its client event and Encore subscription like any listener. When a notification has
  a sibling `.mail.tsx` body, the registrations also call `registerNotificationMails` with the bodies and `#stackra/i18n`'s
  `catalogues`. An app no longer writes the listener or the mail registration by hand; a hand-written listener, action,
  job or service that already injects a notification is kept and gen writes none for it, so nothing is sent twice. A notification sent by hand
  (its `recipients` parameter is not an event) gets no listener. The notifications README now shows the generated call.
- Updated dependencies [92c2e48]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [d9cf37e]
- Updated dependencies [7345f08]
- Updated dependencies [9ae2cfa]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [256d144]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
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
  - @stackra/integrations@0.37.0
  - @stackra/ui@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/csp@0.37.0
  - @stackra/outbox@0.37.0
  - @stackra/events@0.37.0
  - @stackra/support@0.37.0
  - @stackra/clients@0.37.0
  - @stackra/money@0.37.0
  - @stackra/assets@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/i18n@0.37.0

## 0.36.1

### Patch Changes

- @stackra/clients@0.36.1
  - @stackra/money@0.36.1
  - @stackra/integrations@0.36.1
  - @stackra/assets@0.36.1
  - @stackra/database@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/events@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/support@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/outbox@0.36.1
  - @stackra/csp@0.36.1

## 0.36.0

### Minor Changes

- 6e67393: `SuppressionList.addKey(channel, key, reason)` suppresses an address by `suppressionKey`'s hash alone, for a service
  that keeps the list but receives a provider's delivery callback relayed from another service: the relayed event carries
  the hash, so no address crosses the event bus (STA-3554). The `memory` and `postgres` drivers write the same entry `add`
  writes, and `assertSuppressionKey` (new, `.`) refuses a key that is not 64 lower-case hex characters.

### Patch Changes

- Updated dependencies [b9a59f8]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
- Updated dependencies [f895d14]
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/outbox@0.36.0
  - @stackra/clients@0.36.0
  - @stackra/integrations@0.36.0
  - @stackra/assets@0.36.0
  - @stackra/database@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/csp@0.36.0
  - @stackra/money@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/events@0.36.0
  - @stackra/support@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 48d4b80: Add a suppression list and send mail in each reader's language (STA-3543).
  
  - `SuppressionList` port (`./contracts`) with `Suppression` and `SuppressionReason` (`bounced`, `complained`,
    `manual`). Drivers keep a SHA-256 hash of the address, never the address: `MemorySuppressionListDriver` (`.`) and
    `PostgresSuppressionListDriver` (`./node`) over the new `notifications.suppressions` table (migration 0001,
    tenant-owned in the platform form, so a platform entry is honoured by every tenant). `suppressionKey` is exported.
  - `ConnectionMailTransportDriver` takes an optional `SuppressionList` as its last argument. It refuses a suppressed
    recipient with `RecipientSuppressedError` (`recipient_suppressed`, recorded `failed`) before choosing a provider,
    and drops a suppressed `cc` or `bcc` copy.
  - `DeliveryRecorded` (`notifications.delivery.recorded.v1`) gains the `bounced` and `complained` statuses in version 1
    (owner ruling Q18: no consumer has shipped).
  - `NotificationsNotifierDriver` takes an optional `IdentityResolver` as its last argument and renders each mail in the
    reader's own language (matched to the shipped locales; the default for an address, an unshipped language or no
    resolver), once per locale, right-to-left for Arabic. Every language is read before anything is queued; a
    principal identity refuses for good (unknown, no verified address) reads the default and is still sent.
    `NotifierMessage` gains `locale`.

### Patch Changes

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
- Updated dependencies [1f9406f]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/clients@0.35.0
  - @stackra/outbox@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/integrations@0.35.0
  - @stackra/events@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/container@0.35.0
  - @stackra/assets@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/csp@0.35.0
  - @stackra/money@0.35.0
  - @stackra/support@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 2677a78: A mail body can now carry HTML that a tenant or a client wrote, safely. `useMail()` returns `richText(html, policy?)`, which renders the HTML only as `@stackra/csp`'s `sanitizeHtml` keeps it (the rich-text allowlist: no script, style, event handler, `style` attribute, image or non-http(s)/mailto link), so a branch's welcome note from the console editor can go into a mail without becoming an XSS hole in the mail client; the sanitized text is in the plain-text part too, and a host may pass a narrower `HtmlPolicy`, which is intersected with the rich-text default so it can never widen it (an `img` with a tracking `src` or a link `target` stays dropped). `@stackra/csp` exports `narrowHtmlPolicy(policy, base?)`, that intersection, for any caller that takes a policy from a host. `@stackra/notifications` now depends on `@stackra/csp`. `@stackra/oxlint-config` turns on `react/no-danger` at error in every `*.mail.tsx`, so a mail body never writes `dangerouslySetInnerHTML` itself: replace any such site with `richText(html)` (STA-2582).

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- c08a069: The `postgres` cache driver quotes the configured `postgres.schema` with `quoteIdentifier` in every statement, so a
  schema name that is not a snake_case Postgres identifier is refused at the statement instead of reaching the SQL text;
  the tag upsert names the existing row through the alias `kept`. The mail renderer's `richText` hands
  `sanitizeHtml(html, policy === undefined ? undefined : narrowHtmlPolicy(policy))` straight to the sink; the HTML it
  keeps is unchanged. Both changes clear the Semgrep findings that failed the SAST job on main.
- Updated dependencies [4d1952d]
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [2677a78]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/outbox@0.34.0
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/csp@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/integrations@0.34.0
  - @stackra/support@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/assets@0.34.0
  - @stackra/clients@0.34.0
  - @stackra/container@0.34.0
  - @stackra/events@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/money@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/outbox@0.33.1
  - @stackra/clients@0.33.1
  - @stackra/money@0.33.1
  - @stackra/integrations@0.33.1
  - @stackra/assets@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/events@0.33.1
  - @stackra/i18n@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [22493bf]
  - @stackra/i18n@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/clients@0.33.0
  - @stackra/integrations@0.33.0
  - @stackra/outbox@0.33.0
  - @stackra/assets@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/money@0.33.0
  - @stackra/container@0.33.0
  - @stackra/events@0.33.0
  - @stackra/validation@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
- Updated dependencies [54db249]
  - @stackra/config@0.32.0
  - @stackra/ui@0.32.0
  - @stackra/clients@0.32.0
  - @stackra/integrations@0.32.0
  - @stackra/assets@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/i18n@0.32.0
  - @stackra/outbox@0.32.0
  - @stackra/money@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/events@0.32.0
  - @stackra/support@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Minor Changes

- 11c3d3f: The notifications kit blocks (ADR 0504). `@stackra/notifications/react` adds `NotificationInbox` (the header bell and
  its grouped inbox, or the same list in place) and `NotificationPreferences` (each topic with one switch per channel; a
  channel the organisation or the law keeps on shows disabled). The new `@stackra/notifications/native` entry adds the
  native `NotificationInbox` and `PushPrimer` (a card that explains push before the system asks, as a sheet or inline in
  onboarding). The blocks talk to the server through two new client ports in `./contracts`,
  `NotificationPreferencesClient` and `PushRegistration` (with `NotificationPreferenceRow`, `PushPermission` and
  `PrimerTrigger`), with memory drivers in `./testing`. Every word comes from the host.

### Patch Changes

- Updated dependencies [0f05f60]
- Updated dependencies [7179d1a]
  - @stackra/i18n@0.31.0
  - @stackra/ui@0.31.0
  - @stackra/clients@0.31.0
  - @stackra/integrations@0.31.0
  - @stackra/outbox@0.31.0
  - @stackra/money@0.31.0
  - @stackra/assets@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/events@0.31.0
  - @stackra/support@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8c17109]
- Updated dependencies [98a8940]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d5a7d0a]
  - @stackra/contracts@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/outbox@0.30.0
  - @stackra/container@0.30.0
  - @stackra/clients@0.30.0
  - @stackra/integrations@0.30.0
  - @stackra/money@0.30.0
  - @stackra/assets@0.30.0
  - @stackra/config@0.30.0
  - @stackra/events@0.30.0
  - @stackra/i18n@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
- Updated dependencies [4cc17e5]
- Updated dependencies [0e8f570]
- Updated dependencies [1b88340]
  - @stackra/container@0.29.0
  - @stackra/integrations@0.29.0
  - @stackra/clients@0.29.0
  - @stackra/outbox@0.29.0
  - @stackra/money@0.29.0
  - @stackra/assets@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/events@0.29.0
  - @stackra/i18n@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- @stackra/clients@0.28.0
  - @stackra/integrations@0.28.0
  - @stackra/outbox@0.28.0
  - @stackra/money@0.28.0
  - @stackra/assets@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/events@0.28.0
  - @stackra/i18n@0.28.0
  - @stackra/support@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies [df74e1d]
- Updated dependencies [8a70552]
- Updated dependencies [7d284f2]
  - @stackra/integrations@0.27.0
  - @stackra/outbox@0.27.0
  - @stackra/clients@0.27.0
  - @stackra/money@0.27.0
  - @stackra/assets@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/events@0.27.0
  - @stackra/i18n@0.27.0
  - @stackra/support@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [ceceef3]
- Updated dependencies [031a1f7]
- Updated dependencies [9d0dd67]
  - @stackra/integrations@0.26.0
  - @stackra/outbox@0.26.0
  - @stackra/clients@0.26.0
  - @stackra/money@0.26.0
  - @stackra/assets@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/events@0.26.0
  - @stackra/i18n@0.26.0
  - @stackra/support@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/outbox@0.25.0
  - @stackra/clients@0.25.0
  - @stackra/integrations@0.25.0
  - @stackra/money@0.25.0
  - @stackra/assets@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/events@0.25.0
  - @stackra/i18n@0.25.0
  - @stackra/support@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/clients@0.24.0
  - @stackra/integrations@0.24.0
  - @stackra/outbox@0.24.0
  - @stackra/money@0.24.0
  - @stackra/assets@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/events@0.24.0
  - @stackra/i18n@0.24.0
  - @stackra/support@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Minor Changes

- e86d519: Messages can carry buttons. `MessageAction` (`label`, `url`, optional `style`) is new; `OutboundChatMessage.actions`
  lists the buttons under a chat message, and `OutboundPush` gains `category` (the app's action category, Expo
  `categoryId`) and `actions` (the links behind its buttons). The `device` push driver passes both through: to Expo as
  `categoryId` with the links in `data.actions`, and in the Web Push payload. Notify uses them for the approvals bot's
  one-tap Approve and Reject (ADR 0533).

### Patch Changes

- 6edeee4: Peers no longer fork a product's install. pnpm gives a package one variant per set of resolved peers, so an optional
  peer one member installs and another does not split every dependent in two: a product with connectors (react-dom for
  their tests) and a pglite service resolved two copies of @stackra/integrations, whose classes then failed each other's
  checks. `@stackra/database`'s test-only packages (PGlite and its extensions, Faker, Testcontainers) are no longer peers:
  its testing entry loads them from the member running the tests, as their devDependencies. `react-dom` is a required peer
  of `@stackra/ui`, `@stackra/app` and `@stackra/notifications`. `stackra validate` refuses a test-only package as a
  library's peer and an optional `react-dom` (`forking-peers`).
- Updated dependencies [d002763]
- Updated dependencies [c0237a4]
- Updated dependencies [1d76993]
- Updated dependencies [a42a80c]
  - @stackra/integrations@0.23.0
  - @stackra/clients@0.23.0
  - @stackra/outbox@0.23.0
  - @stackra/money@0.23.0
  - @stackra/assets@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/events@0.23.0
  - @stackra/i18n@0.23.0
  - @stackra/support@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- 3a9a6be: `@stackra/integrations` is a peer of every library that uses its values (payments, webhooks, documents, notifications,
  pricing, achievements, loyalty-kit), no longer a dependency. As a dependency, pnpm resolved a second copy in a product,
  so a Connection's base and `makeConnection` came from different copies and every Stripe call failed with "StripeConnection
  was not loaded by a ConnectionStore". `stackra validate` refuses the mistake (`hosted-peers`, `HOSTED_PEER_PACKAGES`).
- Updated dependencies [41f3da5]
- Updated dependencies [ae24e3c]
- Updated dependencies [acbee14]
  - @stackra/integrations@0.22.0
  - @stackra/events@0.22.0
  - @stackra/outbox@0.22.0
  - @stackra/clients@0.22.0
  - @stackra/money@0.22.0
  - @stackra/assets@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/i18n@0.22.0
  - @stackra/support@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/clients@0.21.0
  - @stackra/money@0.21.0
  - @stackra/integrations@0.21.0
  - @stackra/assets@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/events@0.21.0
  - @stackra/i18n@0.21.0
  - @stackra/outbox@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/clients@0.20.0
  - @stackra/integrations@0.20.0
  - @stackra/outbox@0.20.0
  - @stackra/money@0.20.0
  - @stackra/assets@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/events@0.20.0
  - @stackra/i18n@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/integrations@0.19.0
  - @stackra/clients@0.19.0
  - @stackra/money@0.19.0
  - @stackra/assets@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/events@0.19.0
  - @stackra/i18n@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/outbox@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- @stackra/clients@0.18.1
  - @stackra/integrations@0.18.1
  - @stackra/money@0.18.1
  - @stackra/assets@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/events@0.18.1
  - @stackra/i18n@0.18.1
  - @stackra/support@0.18.1
  - @stackra/validation@0.18.1
  - @stackra/outbox@0.18.1

## 0.18.0

### Patch Changes

- @stackra/clients@0.18.0
  - @stackra/integrations@0.18.0
  - @stackra/money@0.18.0
  - @stackra/assets@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/events@0.18.0
  - @stackra/i18n@0.18.0
  - @stackra/support@0.18.0
  - @stackra/validation@0.18.0
  - @stackra/outbox@0.18.0

## 0.17.2

### Patch Changes

- @stackra/clients@0.17.2
  - @stackra/integrations@0.17.2
  - @stackra/money@0.17.2
  - @stackra/assets@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/events@0.17.2
  - @stackra/i18n@0.17.2
  - @stackra/support@0.17.2
  - @stackra/validation@0.17.2
  - @stackra/outbox@0.17.2

## 0.17.1

### Patch Changes

- @stackra/integrations@0.17.1
  - @stackra/clients@0.17.1
  - @stackra/money@0.17.1
  - @stackra/assets@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/events@0.17.1
  - @stackra/i18n@0.17.1
  - @stackra/support@0.17.1
  - @stackra/validation@0.17.1
  - @stackra/outbox@0.17.1

## 0.17.0

### Patch Changes

- @stackra/clients@0.17.0
  - @stackra/money@0.17.0
  - @stackra/integrations@0.17.0
  - @stackra/assets@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/events@0.17.0
  - @stackra/i18n@0.17.0
  - @stackra/support@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/outbox@0.17.0

## 0.16.0

### Minor Changes

- cc4cc20: The Web Push VAPID contact is configuration now: `NotificationsConfig.webPushVapidSubject` (a `mailto:` or `https://`
  URL set in the member runway's config), which `DevicePushTransportDriver` takes as an optional last constructor
  argument. Until a host passes it, the driver still reads the `WEB_PUSH_VAPID_SUBJECT` secret.

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/clients@0.16.0
  - @stackra/integrations@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/events@0.16.0
  - @stackra/i18n@0.16.0
  - @stackra/outbox@0.16.0
  - @stackra/assets@0.16.0
  - @stackra/money@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [0b0cf51]
  - @stackra/outbox@0.15.0
  - @stackra/integrations@0.15.0
  - @stackra/clients@0.15.0
  - @stackra/money@0.15.0
  - @stackra/assets@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/events@0.15.0
  - @stackra/i18n@0.15.0
  - @stackra/support@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/clients@0.14.4
  - @stackra/integrations@0.14.4
  - @stackra/money@0.14.4
  - @stackra/assets@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/events@0.14.4
  - @stackra/i18n@0.14.4
  - @stackra/support@0.14.4
  - @stackra/validation@0.14.4
  - @stackra/outbox@0.14.4

## 0.14.3

### Patch Changes

- @stackra/clients@0.14.3
  - @stackra/money@0.14.3
  - @stackra/integrations@0.14.3
  - @stackra/assets@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/events@0.14.3
  - @stackra/i18n@0.14.3
  - @stackra/support@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/outbox@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/clients@0.14.2
  - @stackra/money@0.14.2
  - @stackra/integrations@0.14.2
  - @stackra/assets@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/events@0.14.2
  - @stackra/i18n@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/outbox@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- @stackra/clients@0.14.1
  - @stackra/money@0.14.1
  - @stackra/integrations@0.14.1
  - @stackra/assets@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/events@0.14.1
  - @stackra/i18n@0.14.1
  - @stackra/support@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/outbox@0.14.1

## 0.14.0

### Patch Changes

- @stackra/clients@0.14.0
  - @stackra/money@0.14.0
  - @stackra/integrations@0.14.0
  - @stackra/assets@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/events@0.14.0
  - @stackra/i18n@0.14.0
  - @stackra/support@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/outbox@0.14.0

## 0.13.0

### Patch Changes

- @stackra/clients@0.13.0
  - @stackra/money@0.13.0
  - @stackra/integrations@0.13.0
  - @stackra/assets@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/events@0.13.0
  - @stackra/i18n@0.13.0
  - @stackra/support@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/outbox@0.13.0

## 0.12.0

### Patch Changes

- @stackra/clients@0.12.0
  - @stackra/money@0.12.0
  - @stackra/integrations@0.12.0
  - @stackra/assets@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/events@0.12.0
  - @stackra/i18n@0.12.0
  - @stackra/support@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/outbox@0.12.0

## 0.11.1

### Patch Changes

- @stackra/clients@0.11.1
  - @stackra/money@0.11.1
  - @stackra/integrations@0.11.1
  - @stackra/assets@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/events@0.11.1
  - @stackra/i18n@0.11.1
  - @stackra/support@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/outbox@0.11.1

## 0.11.0

### Patch Changes

- @stackra/clients@0.11.0
  - @stackra/money@0.11.0
  - @stackra/integrations@0.11.0
  - @stackra/assets@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/events@0.11.0
  - @stackra/i18n@0.11.0
  - @stackra/support@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/outbox@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/clients@0.10.0
  - @stackra/integrations@0.10.0
  - @stackra/assets@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/i18n@0.10.0
  - @stackra/outbox@0.10.0
  - @stackra/money@0.10.0
  - @stackra/container@0.10.0
  - @stackra/events@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [681d01a]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/clients@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/integrations@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/events@0.9.0
  - @stackra/i18n@0.9.0
  - @stackra/outbox@0.9.0
  - @stackra/money@0.9.0
  - @stackra/assets@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/outbox@0.8.0
  - @stackra/clients@0.8.0
  - @stackra/money@0.8.0
  - @stackra/integrations@0.8.0
  - @stackra/assets@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/events@0.8.0
  - @stackra/i18n@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- @stackra/clients@0.7.1
  - @stackra/integrations@0.7.1
  - @stackra/money@0.7.1
  - @stackra/assets@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/events@0.7.1
  - @stackra/i18n@0.7.1
  - @stackra/support@0.7.1
  - @stackra/validation@0.7.1
  - @stackra/outbox@0.7.1

## 0.7.0

### Patch Changes

- @stackra/clients@0.7.0
  - @stackra/integrations@0.7.0
  - @stackra/money@0.7.0
  - @stackra/assets@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/events@0.7.0
  - @stackra/i18n@0.7.0
  - @stackra/support@0.7.0
  - @stackra/validation@0.7.0
  - @stackra/outbox@0.7.0

## 0.6.1

### Patch Changes

- @stackra/clients@0.6.1
  - @stackra/money@0.6.1
  - @stackra/integrations@0.6.1
  - @stackra/assets@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/events@0.6.1
  - @stackra/i18n@0.6.1
  - @stackra/support@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/outbox@0.6.1

## 0.6.0

### Patch Changes

- @stackra/outbox@0.6.0
  - @stackra/clients@0.6.0
  - @stackra/money@0.6.0
  - @stackra/integrations@0.6.0
  - @stackra/assets@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/events@0.6.0
  - @stackra/i18n@0.6.0
  - @stackra/support@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/outbox@0.5.1
  - @stackra/clients@0.5.1
  - @stackra/integrations@0.5.1
  - @stackra/money@0.5.1
  - @stackra/assets@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/events@0.5.1
  - @stackra/i18n@0.5.1
  - @stackra/support@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [d7f72d3]
  - @stackra/i18n@0.5.0
  - @stackra/clients@0.5.0
  - @stackra/integrations@0.5.0
  - @stackra/money@0.5.0
  - @stackra/assets@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/events@0.5.0
  - @stackra/support@0.5.0
  - @stackra/validation@0.5.0
  - @stackra/outbox@0.5.0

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
- Updated dependencies [90f55b1]
- Updated dependencies [688cf0c]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [79dc807]
- Updated dependencies [5f63e58]
- Updated dependencies [5fc0db7]
- Updated dependencies [58c7da9]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/events@0.4.0
  - @stackra/integrations@0.4.0
  - @stackra/outbox@0.4.0
  - @stackra/support@0.4.0
  - @stackra/clients@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/i18n@0.4.0
  - @stackra/money@0.4.0
  - @stackra/assets@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [869d976]
- Updated dependencies [a60f4e9]
  - @stackra/assets@0.3.0
  - @stackra/clients@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/events@0.3.0
  - @stackra/i18n@0.3.0
  - @stackra/integrations@0.3.0
  - @stackra/money@0.3.0
  - @stackra/outbox@0.3.0
  - @stackra/support@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [9085c41]
  - @stackra/errors@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/clients@0.2.0
  - @stackra/integrations@0.2.0
  - @stackra/outbox@0.2.0
  - @stackra/assets@0.2.0
  - @stackra/money@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/events@0.2.0
  - @stackra/i18n@0.2.0
  - @stackra/support@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 3a94a6e: Follow the phone's system-owned settings (STA-1536): the `SystemSettings` port with its memory driver and the abstract
  `ExpoSystemSettingsDriver` (App Tracking Transparency, Low Power Mode, an expensive connection, background refresh and
  the settings deep link), `createNotificationChannels` for one Android channel per category, `OutboundPush.channelId`,
  and `ConsentLedger.setAppTrackingDenied`, which refuses marketing on the client and in the signed snapshot.
- 6cf9d13: Content-free templates and mandatory categories (STA-964, ACA-539): `assertContentFree` refuses a content-free
  template that reads anything but the record's kind and link (`CONTENT_FREE_FIELDS`, `ContentFreeData`) with
  `RestrictedFieldError`, and `resolveTemplate` runs it; `NotificationsConfig.mandatoryCategories` lists, per pack, the
  categories a recipient cannot mute (`canMute`) and quiet hours never hold (`sendAfter`). New lang key
  `templates.content_free.record` in all seven locales.
- 2d7c8b3: <!--
  Stackra file contract:
  Purpose: the release note of stackra-207 (STA-1360) for @stackra/notifications.
  Boundary: documentation only.
  Runtime: none
  Governing contract: ADR 0177 (changesets); stackra-207.
  -->
  
  Add `NotificationDeliveryEvent` (`./contracts`: `deliveryId`, `channel`, `provider`, `status` of sent, delivered,
  failed or revoked, and `at`) and the `DeliveryRecorded` integration event (`notifications.delivery.recorded.v1`). The
  mail, SMS, WhatsApp and push transports take an optional `EventOutbox` (and the connection transports an optional
  `Clock`) and record each sent, refused or revoked delivery through it. New dependency: `@stackra/events`.
- d5141be: Config `notifications.target` picks the `notifications` driver's built-in target: `messages` (default, unchanged) or
  `delivery` (`DELIVERY_NOTIFIER_TARGET`, `delivery.message.send@1` with the category code, template values, rendered
  mail and Market). `Notification({ messageCategory })` names the delivery service's category code.
  `Recipient.address(email)` addresses a person with no account; `NotifierTarget.addressPayload` and the
  `NotifierAddressMessage` type carry it (ADR 0422 as amended, STA-1235).
- 0a8f35f: Add the inbound WhatsApp port (ADR 0448): `WhatsAppInbound` with `InboundWhatsApp` (text, native cart with
  `MoneyAmount` prices, button and list replies) in `./contracts`, the `memory` and `meta` (Cloud API) drivers, and
  Meta's webhook signature recipe `META_WHATSAPP_WEBHOOK_SIGNATURE`.
- fbb5a2e: `OutboundMail` gains `cc`, `bcc`, `replyTo`, `headers` and `attachments` (`MailAttachment`: bytes or a storage `ref`,
  with an inline `contentId`). `ConnectionMailTransportDriver` passes them through, refuses a part outside the sender's
  `supports` with `MailFeatureUnsupportedError` before calling it, and refuses injected headers. New `PreferenceStore`
  port with `MemoryPreferenceStoreDriver` and `preferenceAllows` (mandatory categories are never turned off), the signed
  one-click unsubscribe link (`unsubscribeLink`, `verifyUnsubscribeToken`, HMAC with the `NOTIFICATIONS_UNSUBSCRIBE_KEY`
  secret) and the RFC 8058 `listUnsubscribeHeaders` for bulk categories. Config adds `unsubscribeUrl` and
  `unsubscribeKey` (stackra-218, STA-1376).
- 975a6c1: Add the `./node` entry with `NotificationsNotifierDriver`, the `notifications` Notifier driver: it renders each
  notification's mail (subject and `.mail.tsx` body) and queues `messages.message.send@1` on the notifications service
  through `@stackra/clients`, once per principal. `registerNotificationMails` records the mail bodies and lang loaders it
  renders with. Follow-up that must land before the template selects `driver: notifications` for staging or production: gen's emit-registrations does not yet emit `registerNotificationMails`, so every mail notification throws a TypeError until it does. `NotifierDriverName` and `NotificationsConfig$` accept `notifications`. Add the
  `SmsTransport`, `InAppStore` and `ChatTransport` channel ports to `./contracts`, with `SmsTransportFake`,
  `InAppStoreFake` and `ChatTransportFake` in `./testing`.
- dd7825c: `NotificationsNotifierDriver` takes a `NotifierTarget` (any action and a payload mapper given the template, category,
  principal, market and rendered channels); `MESSAGES_NOTIFIER_TARGET` keeps the old default. `InAppMessage` gains a
  required `product`, and `InAppStore.list` filters by it (ADR 0422).
- 2787c1e: Add `@stackra/notifications`, messages to people (ADR 0086, 0223 as amended by 0294): the `Notification({ category })`
  kind base, `NotificationCategory`, `Recipient`, the `Notifier` port with its `memory` driver and `NotificationsConfig`,
  the `MailTransport` port in `./contracts`, `useMail` and `MailProps` for `.mail.tsx` bodies in `./react`, and
  `renderMail`, `MemoryNotifier` and `MailTransportFake` in `./testing`.
- c9c0342: Add provider drivers chosen per tenant and Market through `@stackra/integrations`' `ProviderResolver` (ADR 0356):
  Resend and SES (SigV4) mail; Unifonic, Taqnyat, Twilio and Cequens SMS; the WhatsApp Cloud API as its own
  `WhatsAppTransport` channel; Expo and Web Push (VAPID, `aes128gcm`) through `PushTransport` with dead-device revocation
  (`PushTokenStore`) and Expo receipts; Twilio voice as a `VoiceGateway` with TwiML. Connection transports send once per
  idempotency key through the new `SendLog` port. Add `resolveTemplate` (the cascade of code defaults and scope overrides
  along the locale chain, with content-free variants for restricted records), `sendAfter` (quiet hours with mandatory
  categories from settings) and `dueEscalations` (acknowledgement and escalation from rule data), plus the
  `NotificationChannel` and `TemplateVariant` enums and push and WhatsApp test fakes.
- 2e21e6a: Ship the `notifications` catalogue (category and channel names, the content-free template and the mail footer) in
  the seven languages, and include `assets` in the published files (STA-788, ADR 0403).
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- fc51f13: Move every vendor Integration out of Stackra (owner decision R3-8, STA-1281): the Stripe, Checkout.com, Moyasar,
  HyperPay, Paymob, Fawry, Tabby and Tamara drivers and `PAYMENT_CONNECTIONS`; the Resend, SES, Unifonic, Taqnyat,
  Twilio, Cequens, Meta WhatsApp and Expo drivers and the `*_CONNECTIONS` maps; and Chatwoot now live in the OS
  integrations service. The ports and shared machinery stay. `ConnectionPaymentGatewaysDriver` and the
  `Connection*TransportDriver`s take the host's connection class per provider code as their third argument, and
  `DevicePushTransportDriver` takes any Integration with a managed client for Expo; callers of the ports are unchanged.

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
- fd13f0e: Import the shared helpers from `@stackra/support` and delete the local copies (stackra-224): notifications
  (`base64url`, `htmlToText`), webhooks and licensing (`decodeBase64`; licensing also `isRecord`), rules (`isRecord`),
  data-transfer and identity (`crc32`), documents and experience (`escapeHtml`; experience's `./edge` and `./server`
  re-export support's), experience (`htmlToText`: the text part now has a blank line after each block, as notifications'
  did), seo and brand-kit (`escapeXml`; brand-kit now refuses a control character), market-packs (`canonicalJson`: the
  one canonical form, so integer-like keys sort as text), gen (`snakeCase`, `kebabCase`, `camelCase`, `pascalCase`),
  panel (`snakeCase`), calendar (`ageOn`, re-exported beside `LeapBirthday`) and identity (`ageOn`). Identity's
  `ActForOptions` gains `leapBirthday` (the market pack's 29 February rule; `march_1` when absent, the earlier
  behaviour). New dependency for each except licensing: `@stackra/support`.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [072a443]
- Updated dependencies [0061a8e]
- Updated dependencies [2787c1e]
- Updated dependencies [0abe92d]
- Updated dependencies [0202770]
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
- Updated dependencies [fb93026]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [3a9eb7e]
- Updated dependencies [cc8db5e]
- Updated dependencies [e7a388a]
- Updated dependencies [2787c1e]
- Updated dependencies [0a38324]
- Updated dependencies [e1dde33]
- Updated dependencies [6d04650]
- Updated dependencies [2787c1e]
- Updated dependencies [d9d5187]
- Updated dependencies [fd1a986]
- Updated dependencies [2787c1e]
- Updated dependencies [2ead19c]
- Updated dependencies [a9d39cf]
- Updated dependencies [ae5f6cd]
- Updated dependencies [24671ba]
- Updated dependencies [975a6c1]
- Updated dependencies [865cf77]
- Updated dependencies [90e65ce]
- Updated dependencies [0046fbd]
- Updated dependencies [834d55b]
- Updated dependencies [c2b8ed4]
- Updated dependencies [2787c1e]
- Updated dependencies [47cc2f6]
- Updated dependencies [2432cca]
- Updated dependencies [ffda24c]
- Updated dependencies [fa0ed99]
- Updated dependencies [09823c1]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [c56d7fe]
- Updated dependencies [2787c1e]
- Updated dependencies [5fe0327]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [09080ac]
- Updated dependencies [0a20a9f]
- Updated dependencies [2787c1e]
- Updated dependencies [3d34a5d]
- Updated dependencies [3b19f6d]
- Updated dependencies [6745073]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [37e1aa8]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [f04fec9]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [fc51f13]
- Updated dependencies [c7e6988]
- Updated dependencies [d19a3d5]
  - @stackra/integrations@0.1.0
  - @stackra/assets@0.1.0
  - @stackra/events@0.1.0
  - @stackra/outbox@0.1.0
  - @stackra/clients@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/i18n@0.1.0
  - @stackra/money@0.1.0
  - @stackra/support@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
