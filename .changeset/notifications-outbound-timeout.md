---
"@stackra/notifications": minor
---

`NotificationsConfig.webPushTimeout` (a `Duration`, default `PT10S`, at most five minutes), how long the `device` push driver waits for a browser's push service. A Web Push now goes through `outboundFetch` (ADR 0260 amendment 2026-12-09, STA-3923), once, so a push service that never answers is `ProviderUnavailableError` (retried by the delivery job) instead of hanging the send. The `app_services` mail driver goes through `outboundFetch` too, bounded by the existing `appServicesTimeoutMs`; its timeout is still `ProviderUnavailableError` with reason `timeout`.

Upgrade note: nothing to change; a host that passes no config to the `device` driver gets the 10 second default. `@stackra/notifications` now depends on `@stackra/transport`.
