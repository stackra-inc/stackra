# AGENTS — @stackra/webhooks

<!--
Stackra file contract:
Purpose: the rules an agent follows when it changes @stackra/webhooks.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0224; ADR 0308; ADR 0294; ADR 0448.
-->

Standard Webhooks signing and verification, the inbound receiver of `WebhookEvent<I>`, and outbound delivery of
`webhook: true` integration events as a queue job with a delivery log (ADR 0224, ADR 0308 rules 15 to 17). Member at
`packages/communication/webhooks` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305). Entries `.`,
`./contracts`, `./node`, `./testing`.

## Where code goes

| You are writing…                                 | It goes in…                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| The sender port or a type it uses                | `src/contracts/{ports,types}/`                                      |
| A scheme, a signer, a verifier, a registry       | `src/core/{enums,functions,constants}/`                             |
| An isomorphic driver, refusal or service         | `src/core/{drivers,errors,services}/`                               |
| A model, its service, the job, the listener      | `src/node/{models,services,actions,listeners}/`                     |
| A store or log driver over this package's tables | `src/node/drivers/`                                                 |
| The job's input and its shipped schema           | `src/node/schemas/`, `src/node/constants/<name>-schema.constant.ts` |
| A migration                                      | `src/node/database/migrations/<NNNN>-<name>.migration.ts`           |
| A test helper                                    | `src/testing/{functions,constants,types}/`                          |
| A test                                           | `__tests__/<name>.<kind>.test.ts` beside it                         |

## Entries and barrels

- `src/{core,contracts,node,testing}/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add
  every new public file to its barrel and to that entry's `index.test.ts`.
- `src/contracts/` is the leaf; `core` imports it, `node` imports `core`, `testing` imports `core`. Nothing in `.`
  touches a database: the models, the services, the job and the listener are `./node`'s.
- `DELIVER_WEBHOOK_INPUT_SCHEMA` mirrors `DeliverWebhookInput` by hand until gen compiles this package's schemas.
- `./testing` registers its plugin when imported; `sideEffects` stays `false`.

## This package

- This package imports `@stackra/integrations` (the Integration's `webhooks` option, `ConnectionStore`,
  `resolvePlaceholders`, `InvalidSignatureError`), never the reverse: integrations types `webhooks.scheme` as the code
  string and `registerWebhookEvents` checks it against `SignatureScheme`.
- Verify before parsing: `WebhookReceiver` never reads a field of a body whose signature failed. A connection's URL
  resolves its secret on the connection only, the platform's URL on the Integration's `@Secret` field only; never add a
  fallback between the two.
- A refusal of an inbound webhook is a typed refusal with the right status, never a raw throw that answers 500 (a
  provider retries a 500 forever): a body that does not parse is `WebhookPayloadInvalidError` (400). The receiver's
  counters (`WEBHOOK_METRICS`) carry `provider` only; event types, ids and bodies never become labels, and a log line
  never carries a body. A wiring mistake fails at boot (`assertRouted`), not per delivery (STA-3960).
- Compare signatures only through `crypto.subtle.verify` (constant time); never compare signature strings. A token,
  shared value or plain digest is compared through `sameBytes` (MACs both under a one-call random key, then verifies).
- The regional gateway schemes (`body_token`, `aes_gcm_body`, `ordered_field_hmac`, `labelled_field_hmac`,
  `keyed_field_digest`, `shared_header`, `jwt_hs256`, STA-1357) read their data from `webhooks.recipe`; `authenticBody` is the one place the
  receiver picks a verifier, and `RECIPE_FIELDS` in `registerWebhookEvents` lists the fields each needs. They stay
  marked certification pending (owner decision D3) until certified against a sandbox; vendor field lists and header
  names are OS integrations data, never constants here.
- A provider whose signature is an HMAC over the raw body and headers is Integration data: `scheme: "hmac"` with its
  `webhooks.signature` recipe, verified by `verifyHmacWebhook`. Never add a per-provider verifier for such a scheme;
  add a `SignatureScheme` code only for a scheme a recipe cannot describe. A recipe this package ships for a provider
  whose Integration lives elsewhere (`CHATWOOT_WEBHOOK_SIGNATURE`, ADR 0448) is a `src/core/constants/` data constant
  with a test that signs and verifies a sample through `verifyHmacWebhook`.
- Secrets are read blind from the `SecretStore` (or the loaded connection) at the moment of signing or verifying and
  kept nowhere: not in a job input, the delivery log, an event, a log line or an error (ADR 0173, ADR 0308 rule 20).
- A delivery attempt is logged in its own transaction (`WebhookDeliveryService.record`) before the refusal that makes
  the queue retry it; the job's `webhook-id` is the event id on every attempt.
- `DeliverWebhookAction` and `SendWebhooksListener` depend on the `WebhookEndpointStore` and `WebhookDeliveryLog` ports,
  never on the models or their services: a service with its own tables binds its drivers (the `model` drivers are the
  defaults). A store resolves secret values only in `target`, at the attempt; the job input carries a store's receiver
  id (any prefix), never a secret.
- One attempt is `attemptWebhook` (sign, post or write, outcome); the job adds only the log, the refusal and the
  disable. Change delivery behaviour there, not in the job. Every body is `webhookBody`.
- `attemptWebhook` routes by the receiver URL: `s3:` through `WebhookObjectSink`, anything else through
  `WebhookSender`; an object key is derived from the event id and its day, never the attempt's time.
- A gated event's entitlement is registration data (`OUTBOUND_EVENT_ENTITLEMENTS`); the `model` store reads
  subscribers only through `WebhookEndpointService.subscribedTo`, which rechecks the grant; a host store applies its own
  gate.
- No tenant word is declared here (R-59, ADR 0323): a scope is a `ScopeRef`; the listener reads the event envelope's
  `scopeId`.
- Every outbound call has a time limit from `WebhooksConfig` (`deliveryTimeout` for the `http` sender, `objectTimeout` for the
  `s3` sink, ADR 0260 amendment 2026-12-09): the sender goes through `outboundFetch`, the sink's S3 client is built with
  `awsClientOptions`, each once (the queue owns the retries). A new outbound call adds a `Duration` field to
  `WebhooksOptions` and `WEBHOOKS_CONFIG_SCHEMA` (checked with `isOutboundTimeout`), never a literal.
- No parameter properties and no `#private` fields: services typecheck this source under `erasableSyntaxOnly`.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data          | Where                                   | Handling                                                                                       |
| ------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Event payload | the delivery job's input (`queue.jobs`) | the outbound event's fields; removed when the job ends, kept while dead-lettered; never logged |
| Endpoint URL  | `webhooks.webhook_endpoints.url`        | the receiver a scope registered; shown to that scope only                                      |
| Delivery log  | `webhooks.webhook_deliveries`           | ids, the wire name and the answer status only; no body, header or secret                       |
