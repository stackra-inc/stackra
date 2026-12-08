---
"@stackra/notifications": minor
---

Add `AppServicesMailTransportDriver`, the `app_services` `MailTransport` (STA-3635): an app hosted on a platform
(a member app on Workers for Platforms) sends each mail through the platform's app-services route
(`POST <appServicesUrl>/api/app-services/email/send`) with plain `fetch`, so it runs on workerd and holds no provider
key or SDK. The platform adds the app's identity and chooses the provider behind the route.

- New config fields on `NotificationsConfig`: `appServicesUrl` (empty by default; the driver fails closed while it is
  empty), `appServicesMailKind` (`notification`) and `appServicesTimeoutMs` (10 seconds).
- The delivery's idempotency key is sent as `Idempotency-Key`, so a retried job never sends twice.
- Copies, attachments and headers other than the platform's own `List-Unsubscribe` ones are refused with
  `MailFeatureUnsupportedError`; a held address is `RecipientSuppressedError`; outages are `ProviderUnavailableError`
  and other refusals `ProviderRefusedError` with the platform's code only.
