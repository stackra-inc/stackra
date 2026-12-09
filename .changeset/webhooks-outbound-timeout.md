---
"@stackra/webhooks": minor
---

New `WebhooksConfig` (key `webhooks`, `WEBHOOKS_CONFIG_SCHEMA`) with `deliveryTimeout` (a `Duration`, default `PT15S`, the cap ADR 0224 set before it was configurable) and `objectTimeout` (default `PT10S`), each at most five minutes. `HttpWebhookSenderDriver` now posts through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923) and `S3WebhookObjectSinkDriver` builds its S3 clients with `awsClientOptions`; both send once and the queue keeps the retries.

Upgrade note: both drivers now take the config in their constructor (`new HttpWebhookSenderDriver(buildConfig(WebhooksConfig))`); gen wires it, and the manifest lists it. A host that overrides nothing keeps 15 seconds for a delivery; a hanging bucket now fails after 10 seconds instead of hanging.
